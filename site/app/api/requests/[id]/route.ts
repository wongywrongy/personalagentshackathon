import { submitRequest } from "@/lib/requests";
import { getState, mutate } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, ctx: RouteContext<"/api/requests/[id]">) {
  const { id } = await ctx.params;
  const rec = (await getState()).requests.find((r) => r.id === id);
  return rec ? Response.json(rec) : Response.json({ error: "not found" }, { status: 404 });
}

/** POST /api/requests/REQ-1001 {answers:{date, start, ...}} -> submitted */
export async function POST(req: Request, ctx: RouteContext<"/api/requests/[id]">) {
  const { id } = await ctx.params;
  const body = (await req.json().catch(() => ({}))) as { answers?: Record<string, unknown> };
  const rec = await mutate((s) => submitRequest(s, id, body.answers ?? {}));
  return rec ? Response.json(rec) : Response.json({ error: "not found or already submitted" }, { status: 409 });
}
