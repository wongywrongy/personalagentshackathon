import { RUN_STEPS, type GuardVerdict, type LogRow, type Run, type RunStatus, type RunSummary, type StepKey, type StepState } from "./types";

type Patch = Record<string, unknown> & { at?: string; threadId?: string };

function fresh(threadId: string, at: string): Run {
  return { threadId, status: "queued", startedAt: at, updatedAt: at, steps: RUN_STEPS.map((s) => ({ key: s.key, state: "waiting" })), spent: 0, cap: 50, replays: [], guard: [], skipped: [], log: [], email: {} };
}

const str = (v: unknown) => (typeof v === "string" && v ? v : undefined);

const usd = (n: number) => `$${n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
function log(run: Run, at: string, kind: string, text: string, tone?: LogRow["tone"]) {
  (run.log ??= []).push({ at, kind, text: text.replace(/\*\*/g, "").replace(/\s+/g, " ").trim(), tone });
}

/** Fold the append-only log of POST /api/run patches into one run per thread. */
export function foldRuns(events: Patch[]): Record<string, Run> {
  const runs: Record<string, Run> = {};
  const gone = new Set<string>(); // threads deleted from the list; a new start on the thread brings it back
  for (const e of events) {
    const at = e.at ?? new Date().toISOString();
    const id = str(e.threadId) ?? "local";
    if (e.deleted) {
      delete runs[id];
      gone.add(id);
      continue;
    }
    if (gone.has(id) && !e.start) continue;
    gone.delete(id);
    const run = (runs[id] ??= fresh(id, at));
    run.updatedAt = at;
    if (e.start) {
      // a (re)start of the agent on this thread: fresh progress, same client and email
      Object.assign(run, { steps: fresh(id, at).steps, spent: 0, guard: [], skipped: [], log: [], replays: [], stoppedReason: undefined, status: "running" as RunStatus });
    }
    for (const k of ["clientName", "company", "subject", "requestId", "bookingId", "itineraryUrl", "title", "model", "traceUrl"] as const) if (str(e[k])) run[k] = str(e[k]);
    if (typeof e.step === "string") {
      const st = run.steps.find((s) => s.key === (e.step as StepKey));
      if (st) {
        st.state = (e.state as StepState) ?? "done";
        st.at = at;
        // work on a step means the agent is running again (but not while it waits on the client)
        if (st.state === "running" && !["form_sent", "form_submitted"].includes(st.key) && run.status !== "done" && run.status !== "stopped") run.status = "running";
        if (st.key === "invoice" && st.state === "done" && run.status !== "stopped") run.status = "done";
      }
    }
    if (typeof e.status === "string") {
      run.status = e.status as RunStatus;
      run.stoppedReason = e.status === "stopped" ? str(e.stoppedReason) : undefined;
      if (e.status === "stopped") log(run, at, "outcome", `Stopped${run.stoppedReason ? `: ${run.stoppedReason}` : ""}`, run.stoppedReason === "over cap" ? "refused" : undefined);
    }
    if (typeof e.spent === "number") run.spent = e.spent;
    if (typeof e.cap === "number") run.cap = e.cap;
    const rp = e.replay as { lane?: string; url?: string } | undefined;
    if (rp?.lane && rp.url) run.replays = [...run.replays.filter((r) => r.lane !== rp.lane), { lane: rp.lane, url: rp.url }];
    if (e.invoice && typeof e.invoice === "object") {
      const was = run.invoice?.status;
      run.invoice = { ...run.invoice, ...(e.invoice as Run["invoice"]) } as Run["invoice"];
      const inv = run.invoice!;
      if (inv.status !== was && inv.status === "sent") log(run, at, "money in", `Sent invoice ${inv.id} for ${usd(inv.total)} to ${run.clientName ?? "the client"}`);
      if (inv.status !== was && inv.status === "paid") log(run, at, "money in", `${run.clientName ?? "The client"} paid invoice ${inv.id}${inv.total ? ` (${usd(inv.total)})` : ""}`, "paid");
    }
    const pr = e.receipt as { invoice?: string; receipt?: string } | undefined;
    if (pr?.invoice) for (const g of run.guard) if (g.invoice === pr.invoice && g.verdict === "allowed") g.receipt = pr.receipt;
    if (e.smol && typeof e.smol === "object") run.smol = { ...run.smol, ...(e.smol as Run["smol"]) };
    if (e.email && typeof e.email === "object") run.email = { ...run.email, ...(e.email as Run["email"]) };
    const g = e.guard as Partial<GuardVerdict> | undefined;
    if (g?.verdict) {
      run.guard.push({ label: String(g.label ?? ""), verdict: g.verdict, reason: String(g.reason ?? ""), amount: Number(g.amount ?? 0), at, invoice: str(g.invoice) });
      const what = `${g.invoice ? `${g.invoice} ` : ""}${g.label} ${usd(Number(g.amount ?? 0))}`;
      log(run, at, "money out", g.verdict === "refused" ? `Refused by spend_guard: ${what} (${g.reason})` : `Paid ${what} (${g.reason})`, g.verdict === "refused" ? "refused" : "paid");
    }
    const sk = e.skip as { invoice?: string; label?: string; amount?: number; reason?: string } | undefined;
    if (sk?.invoice) {
      run.skipped = [...(run.skipped ?? []).filter((x) => x.invoice !== sk.invoice),
        { invoice: sk.invoice, label: String(sk.label ?? ""), amount: Number(sk.amount ?? 0), reason: String(sk.reason ?? ""), at }];
      log(run, at, "money out", `Skipped by agent: ${sk.invoice} ${sk.label ?? ""} ${usd(Number(sk.amount ?? 0))}. ${sk.reason ?? ""}`, "skipped");
    }
    const lg = e.log as { kind?: string; text?: string } | undefined;
    if (lg?.text) log(run, at, String(lg.kind ?? ""), lg.text);
  }
  return runs;
}

export function summarize(runs: Record<string, Run>): RunSummary[] {
  return Object.values(runs)
    .map((r) => ({
      threadId: r.threadId, clientName: r.clientName, company: r.company, subject: r.subject, status: r.status, stoppedReason: r.stoppedReason,
      updatedAt: r.updatedAt, startedAt: r.startedAt, doneSteps: r.steps.filter((s) => s.state === "done").length, dots: r.steps.map((s) => s.state),
    }))
    .sort((a, b) => b.startedAt.localeCompare(a.startedAt));
}
