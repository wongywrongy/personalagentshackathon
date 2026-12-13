import "server-only";
import { promises as fs } from "node:fs";
import path from "node:path";
import { neon } from "@neondatabase/serverless";
import { seedState, type ScenarioName } from "./seed";
import type { SandboxState } from "./types";

/**
 * The whole sandbox is one JSON document.
 * - With DATABASE_URL set (Neon on Vercel), it lives in one Postgres row.
 * - Without it, it lives in .data/state.json (local dev / laptop).
 */
const DB_URL = process.env.DATABASE_URL;
// On Vercel without a database, only /tmp is writable, and it isn't shared between instances.
const DATA_DIR = process.env.SANDBOX_DATA_DIR ?? (process.env.VERCEL ? "/tmp/sandbox" : path.join(process.cwd(), ".data"));
const FILE = path.join(DATA_DIR, "state.json");
if (process.env.VERCEL && !DB_URL) console.warn("[sandbox] DATABASE_URL is not set; state lives in /tmp and may reset between requests.");

let ensured = false;
async function sql() {
  const q = neon(DB_URL!);
  if (!ensured) {
    await q`CREATE TABLE IF NOT EXISTS sandbox_state (id int PRIMARY KEY, data jsonb NOT NULL, updated_at timestamptz NOT NULL DEFAULT now())`;
    ensured = true;
  }
  return q;
}

async function read(): Promise<SandboxState | null> {
  if (DB_URL) {
    const q = await sql();
    const rows = (await q`SELECT data FROM sandbox_state WHERE id = 1`) as { data: SandboxState }[];
    return rows[0]?.data ?? null;
  }
  try {
    return JSON.parse(await fs.readFile(FILE, "utf8")) as SandboxState;
  } catch {
    return null;
  }
}

async function write(state: SandboxState) {
  if (DB_URL) {
    const q = await sql();
    await q`INSERT INTO sandbox_state (id, data, updated_at) VALUES (1, ${JSON.stringify(state)}::jsonb, now())
            ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data, updated_at = now()`;
    return;
  }
  await fs.mkdir(path.dirname(FILE), { recursive: true });
  const tmp = `${FILE}.${process.pid}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(state, null, 2));
  await fs.rename(tmp, FILE);
}

// Serialize writes within one server process.
let chain: Promise<unknown> = Promise.resolve();

export async function getState(): Promise<SandboxState> {
  const s = await read();
  if (s) return deliverDueReplies(s);
  const fresh = seedState("baseline");
  await write(fresh);
  return fresh;
}

export function mutate<T>(fn: (s: SandboxState) => T | Promise<T>): Promise<T> {
  const run = chain.then(async () => {
    const s = (await read()) ?? seedState("baseline");
    const result = await fn(s);
    await write(s);
    return result;
  });
  chain = run.catch(() => undefined);
  return run;
}

export async function resetState(scenario: ScenarioName) {
  const s = seedState(scenario);
  await (chain = chain.then(() => write(s)).catch(() => undefined));
  return s;
}

export function nextId(s: SandboxState, prefix: string) {
  s.seq += 1;
  return `${prefix}${s.seq}`;
}

/** Barista auto-replies are stored with a due time and delivered on the next read. */
async function deliverDueReplies(s: SandboxState): Promise<SandboxState> {
  const now = Date.now();
  if (!s.shiftboard.pending.some((p) => Date.parse(p.dueAt) <= now)) return s;
  return mutate((st) => {
    const due = st.shiftboard.pending.filter((p) => Date.parse(p.dueAt) <= now);
    st.shiftboard.pending = st.shiftboard.pending.filter((p) => Date.parse(p.dueAt) > now);
    for (const p of due) {
      st.shiftboard.messages.push({ id: nextId(st, "m"), channelId: p.channelId, author: p.baristaId, text: p.text, at: p.dueAt });
      if (p.fillShiftId) {
        const shift = st.shiftboard.shifts.find((x) => x.id === p.fillShiftId);
        if (shift && shift.status !== "Filled") {
          shift.status = "Filled";
          shift.assignee = p.baristaId;
        }
      }
      if (p.releaseShiftId) {
        const shift = st.shiftboard.shifts.find((x) => x.id === p.releaseShiftId);
        if (shift && shift.status === "Offered" && shift.assignee === p.baristaId) {
          shift.status = "Open";
          shift.assignee = undefined;
        }
      }
    }
    return st;
  });
}
