import { createRequest } from "@/lib/requests";
import { mutate } from "@/lib/store";

export const dynamic = "force-dynamic";

/** POST /api/requests {clientName, company, contactEmail, known:[{label,value}], fields:[{id,label,type,...}]} -> {id, url} */
export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return Response.json({ error: "JSON body required" }, { status: 400 });
  const rec = await mutate((s) => createRequest(s, body));
  return Response.json({ id: rec.id, url: `${new URL(req.url).origin}/request/${rec.id}`, fields: rec.fields });
}

export async function GET() {
  const { getState } = await import("@/lib/store");
  return Response.json((await getState()).requests);
}
