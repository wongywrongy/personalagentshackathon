import { mutate, nextId } from "@/lib/store";

export const dynamic = "force-dynamic";

type Json = Record<string, unknown>;
const str = (v: unknown) => (typeof v === "string" ? v : "");

/** Parse "Dana Whitfield <dana@x.test>" into name and address. */
function parseAddress(raw: unknown): { name: string; email: string } {
  if (raw && typeof raw === "object") {
    const o = raw as Json;
    if (Array.isArray(raw)) return parseAddress(raw[0]);
    return { name: str(o.name), email: str(o.email ?? o.address) };
  }
  const s = str(raw);
  const m = s.match(/^\s*"?([^"<]*)"?\s*<([^>]+)>/);
  return m ? { name: m[1].trim(), email: m[2].trim() } : { name: "", email: s.trim() };
}

function stripHtml(html: string) {
  return html.replace(/<br\s*\/?>/gi, "\n").replace(/<\/p>/gi, "\n\n").replace(/<[^>]+>/g, "").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").trim();
}

/**
 * Inbound email webhook (Primitive or anything similar).
 * Accepts JSON or form data with from / to / subject / text|body|html,
 * also nested under `data`, `email` or `message`.
 */
export async function POST(req: Request) {
  let payload: Json = {};
  const ct = req.headers.get("content-type") ?? "";
  if (ct.includes("application/json")) payload = ((await req.json().catch(() => ({}))) as Json) ?? {};
  else payload = Object.fromEntries((await req.formData().catch(() => new FormData())).entries()) as Json;

  const msg = (payload.data ?? payload.email ?? payload.message ?? payload) as Json;
  const from = parseAddress(msg.from ?? msg.sender);
  const to = parseAddress(msg.to ?? msg.recipient);
  const text = str(msg.text ?? msg.body ?? msg.plain ?? msg["body-plain"]) || stripHtml(str(msg.html ?? msg["body-html"]));
  const subject = str(msg.subject) || "(no subject)";
  if (!from.email && !text) return Response.json({ error: "missing from and body" }, { status: 400 });

  const id = await mutate((s) => {
    const id = nextId(s, "msg_");
    s.inbox.unshift({
      id,
      from: from.email,
      fromName: from.name || from.email.split("@")[0],
      to: to.email || "events@steepstudio.test",
      subject,
      body: text,
      receivedAt: new Date().toISOString(),
      read: false,
    });
    return id;
  });
  return Response.json({ ok: true, id });
}
