import { payInvoice } from "@/lib/invoices";
import { appendRunEvent, mutate } from "@/lib/store";

export const dynamic = "force-dynamic";

/** POST /api/invoices/<id>/pay  simulated client payment (no card). Marks the run's invoice step done. ?redirect=1 for the pay page form. */
export async function POST(req: Request, ctx: RouteContext<"/api/invoices/[id]/pay">) {
  const { id } = await ctx.params;
  const inv = await mutate((s) => payInvoice(s, id));
  if (!inv) return Response.json({ error: "not found" }, { status: 404 });
  if (inv.threadId) {
    const at = new Date().toISOString();
    await appendRunEvent({ at, threadId: inv.threadId, invoice: { id: inv.id, total: inv.total, status: "paid" } });
    await appendRunEvent({ at, threadId: inv.threadId, step: "invoice", state: "done" });
  }
  const url = new URL(req.url);
  if (url.searchParams.has("redirect")) return Response.redirect(new URL(`/pay/${id}?paid=1`, url), 303);
  return Response.json(inv);
}
