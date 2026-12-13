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
    return fill(rows[0]?.data ?? null);
  }
  try {
    return fill(JSON.parse(await fs.readFile(FILE, "utf8")) as SandboxState);
  } catch {
    return null;
  }
}

/** Older saved states predate these fields. */
function fill(s: SandboxState | null) {
  if (s) {
    s.requests ??= [];
    s.clientInvoices ??= [];
  }
  return s;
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
  await clearRunEvents();
  return s;
}

/**
 * Run updates are an append-only log, separate from the state document, so the agent's
 * parallel lanes can post status at the same time as they change app data without lost writes.
 */
const RUN_FILE = path.join(DATA_DIR, "run-events.json");
let runEnsured = false;
async function runSql() {
  const q = await sql();
  if (!runEnsured) {
    await q`CREATE TABLE IF NOT EXISTS run_events (id bigserial PRIMARY KEY, data jsonb NOT NULL, at timestamptz NOT NULL DEFAULT now())`;
    runEnsured = true;
  }
  return q;
}
async function readRunFile(): Promise<unknown[]> {
  try {
    return JSON.parse(await fs.readFile(RUN_FILE, "utf8"));
  } catch {
    return [];
  }
}

export async function appendRunEvent(e: Record<string, unknown>) {
  if (DB_URL) {
    const q = await runSql();
    await q`INSERT INTO run_events (data) VALUES (${JSON.stringify(e)}::jsonb)`;
    return;
  }
  const all = await readRunFile();
  all.push(e);
  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.writeFile(RUN_FILE, JSON.stringify(all));
}

export async function runEvents(): Promise<Record<string, unknown>[]> {
  if (DB_URL) {
    const q = await runSql();
    const rows = (await q`SELECT data FROM run_events ORDER BY id`) as { data: Record<string, unknown> }[];
    return rows.map((r) => r.data);
  }
  return (await readRunFile()) as Record<string, unknown>[];
}

async function clearRunEvents() {
  if (DB_URL) {
    const q = await runSql();
    await q`DELETE FROM run_events`;
    return;
  }
  await fs.rm(RUN_FILE, { force: true });
}

export function nextId(s: SandboxState, prefix: string) {
  s.seq += 1;
  return `${prefix}${s.seq}`;
}

/** Barista auto-replies are stored with a due time and delivered on the next read. */
async function deliverDueReplies(s: SandboxState): Promise<SandboxState> {
  const now = Date.now();
  if (!s.smol.pending.some((p) => Date.parse(p.dueAt) <= now)) return s;
  return mutate((st) => {
    const due = st.smol.pending.filter((p) => Date.parse(p.dueAt) <= now);
    st.smol.pending = st.smol.pending.filter((p) => Date.parse(p.dueAt) > now);
    for (const p of due) {
      st.smol.messages.push({ id: nextId(st, "m"), channelId: p.channelId, author: p.baristaId, text: p.text, at: p.dueAt });
      if (p.fillShiftId) {
        const shift = st.smol.shifts.find((x) => x.id === p.fillShiftId);
        if (shift && shift.status !== "Filled") {
          // one more on the crew; the shift is Filled once it has everyone it needs
          const crew = shift.assignees ?? (shift.assignee && shift.status !== "Offered" ? [shift.assignee] : []);
          if (!crew.includes(p.baristaId)) crew.push(p.baristaId);
          shift.assignees = crew;
          shift.assignee = crew[0];
          shift.status = crew.length >= (shift.needed ?? 2) ? "Filled" : "Open";
        }
      }
      if (p.releaseShiftId) {
        const shift = st.smol.shifts.find((x) => x.id === p.releaseShiftId);
        if (shift && shift.status === "Offered" && shift.assignee === p.baristaId) {
          shift.status = "Open";
          shift.assignee = shift.assignees?.[0];
        }
      }
    }
    return st;
  });
}
