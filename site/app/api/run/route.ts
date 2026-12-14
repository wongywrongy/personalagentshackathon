import { foldRuns, summarize } from "@/lib/run";
import { appendRunEvent, runEvents } from "@/lib/store";

export const dynamic = "force-dynamic";

/**
 * POST /api/run  partial update for one client thread. Always send threadId. Any mix of:
 *   {start:true} {step,state} {status,stoppedReason} {clientName,company,subject,requestId,title}
 *   {email:{theirs,ourReply,formUrl,answers}} {spent} {traceUrl} {replay:{lane,url}} {smol:{...}} {guard:{...}} {model}
 *   {deleted:true}  hide the thread from the list (the events stay; a later {start:true} on it shows it again)
 */
export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body || typeof body !== "object") return Response.json({ error: "JSON body required" }, { status: 400 });
  await appendRunEvent({ ...body, at: new Date().toISOString() });
  return Response.json({ ok: true });
}

/** GET /api/run  the newest thread's run (older callers). Use /api/runs and /api/run/<threadId>. */
export async function GET() {
  const runs = foldRuns(await runEvents());
  const newest = summarize(runs)[0];
  return Response.json({ run: newest ? runs[newest.threadId] : null });
}
