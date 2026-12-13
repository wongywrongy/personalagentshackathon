import { getState } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, ctx: RouteContext<"/api/invoices/[id]">) {
  const { id } = await ctx.params;
  const inv = (await getState()).clientInvoices.find((i) => i.id === id);
  return inv ? Response.json(inv) : Response.json({ error: "not found" }, { status: 404 });
}
