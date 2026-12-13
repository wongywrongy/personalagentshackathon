import { createInvoice } from "@/lib/invoices";
import { getState, mutate } from "@/lib/store";

export const dynamic = "force-dynamic";

/** POST /api/invoices {threadId, clientName, contactEmail, lines:[{label,qty,unit,amount}], total} -> {id, url} */
export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return Response.json({ error: "JSON body required" }, { status: 400 });
  const inv = await mutate((s) => createInvoice(s, body));
  return Response.json({ id: inv.id, url: `${new URL(req.url).origin}/pay/${inv.id}`, total: inv.total });
}

export async function GET() {
  return Response.json((await getState()).clientInvoices);
}
