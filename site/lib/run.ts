import { RUN_STEPS, type GuardVerdict, type Run, type StepKey, type StepState } from "./types";

type Patch = Record<string, unknown> & { at?: string };

function fresh(at: string, id: string): Run {
  return { id, status: "running", startedAt: at, steps: RUN_STEPS.map((s) => ({ key: s.key, state: "waiting" })), spent: 0, cap: 50, replays: [], guard: [] };
}

/** Fold the append-only log of POST /api/run patches into the current run. A {start:true} patch begins a new run. */
export function foldRun(events: Patch[]): Run | null {
  let run: Run | null = null;
  let n = 0;
  for (const e of events) {
    const at = e.at ?? new Date().toISOString();
    if (e.start) run = fresh(at, `RUN-${++n}`);
    if (!run) run = fresh(at, `RUN-${++n}`); // an update before any start (e.g. a resumed run) opens one
    if (typeof e.title === "string") run.title = e.title;
    if (typeof e.model === "string") run.model = e.model;
    if (typeof e.step === "string") {
      const st = run.steps.find((s) => s.key === (e.step as StepKey));
      if (st) {
        st.state = (e.state as StepState) ?? "done";
        st.at = at;
      }
      if (e.step === "done" && st?.state === "done") run.status = "done";
    }
    if (typeof e.status === "string") run.status = e.status as Run["status"];
    if (typeof e.spent === "number") run.spent = e.spent;
    if (typeof e.cap === "number") run.cap = e.cap;
    if (typeof e.traceUrl === "string") run.traceUrl = e.traceUrl;
    const rp = e.replay as { lane?: string; url?: string } | undefined;
    if (rp?.lane && rp.url) run.replays = [...run.replays.filter((r) => r.lane !== rp.lane), { lane: rp.lane, url: rp.url }];
    if (e.smol && typeof e.smol === "object") run.smol = { ...run.smol, ...(e.smol as Run["smol"]) };
    const g = e.guard as Partial<GuardVerdict> | undefined;
    if (g?.verdict) run.guard.push({ label: String(g.label ?? ""), verdict: g.verdict, reason: String(g.reason ?? ""), amount: Number(g.amount ?? 0), at });
  }
  return run;
}
