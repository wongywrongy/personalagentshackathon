import { activityFeed } from "@/lib/activity";
import { foldRun } from "@/lib/run";
import { appendRunEvent, getState, runEvents } from "@/lib/store";

export const dynamic = "force-dynamic";

/**
 * POST /api/run  partial updates from the agent, any mix of:
 *   {start:true, title?} {step, state} {spent} {traceUrl} {replay:{lane,url}} {smol:{...}} {guard:{label,verdict,reason,amount}} {model} {status}
 */
export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body || typeof body !== "object") return Response.json({ error: "JSON body required" }, { status: 400 });
  await appendRunEvent({ ...body, at: new Date().toISOString() });
  return Response.json({ ok: true });
}

/** GET /api/run  the current run plus recent activity across the apps. */
export async function GET() {
  const [events, s] = await Promise.all([runEvents(), getState()]);
  return Response.json({ run: foldRun(events), activity: activityFeed(s, 8), scenario: s.scenario });
}
