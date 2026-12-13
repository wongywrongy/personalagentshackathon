import { foldRuns, summarize } from "@/lib/run";
import { runEvents } from "@/lib/store";

export const dynamic = "force-dynamic";

/** GET /api/runs  every client thread, newest first. */
export async function GET() {
  return Response.json(summarize(foldRuns(await runEvents())));
}
