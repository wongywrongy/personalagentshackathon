import { activityFeed } from "@/lib/activity";
import { foldRuns } from "@/lib/run";
import { getState, runEvents } from "@/lib/store";

export const dynamic = "force-dynamic";

/** GET /api/run/<threadId>  one thread's run plus what happened in the apps since it started. */
export async function GET(_req: Request, ctx: RouteContext<"/api/run/[threadId]">) {
  const { threadId } = await ctx.params;
  const [events, s] = await Promise.all([runEvents(), getState()]);
  const run = foldRuns(events)[threadId] ?? null;
  const activity = run ? activityFeed(s, 80).filter((a) => a.at >= run.startedAt).slice(0, 8) : [];
  return run ? Response.json({ run, activity }) : Response.json({ run: null, activity: [] }, { status: 404 });
}
