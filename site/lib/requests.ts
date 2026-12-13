import { ADD_ONS, PACKAGES, type FieldType, type RequestField, type RequestRecord, type SandboxState } from "./types";

const TYPES: FieldType[] = ["date", "time", "text", "number", "choice", "toggle"];
const BASE: Record<string, { label: string; type: FieldType }> = {
  date: { label: "Date", type: "date" },
  start: { label: "Start time", type: "time" },
  end: { label: "End time", type: "time" },
  guests: { label: "Guests", type: "number" },
  location: { label: "Location", type: "text" },
  package: { label: "Package", type: "choice" },
  notes: { label: "Anything else?", type: "text" },
};

/** Keep only allowed field ids; fill labels/options from the catalog; unknown types become text. */
export function cleanFields(raw: unknown): RequestField[] {
  if (!Array.isArray(raw)) return [];
  const out: RequestField[] = [];
  for (const r of raw as Partial<RequestField>[]) {
    const id = String(r?.id ?? "");
    const addOn = id.startsWith("addon-") ? ADD_ONS.find((a) => `addon-${a.value}` === id) : undefined;
    const base = BASE[id];
    if (!base && !addOn) continue;
    if (out.some((f) => f.id === id)) continue;
    const type = addOn ? "toggle" : TYPES.includes(r.type as FieldType) ? (r.type as FieldType) : base?.type ?? "text";
    const f: RequestField = { id, label: String(r.label || addOn?.label || base?.label), type, required: id === "notes" || addOn ? false : r.required !== false };
    if (id === "package") f.options = PACKAGES.map((p) => ({ value: p.value, label: p.label }));
    out.push(f);
  }
  return out;
}

export function createRequest(s: SandboxState, body: Record<string, unknown>): RequestRecord {
  const known = Array.isArray(body.known)
    ? (body.known as { label?: unknown; value?: unknown }[]).filter((k) => k?.label && k?.value).map((k) => ({ label: String(k.label), value: String(k.value) }))
    : [];
  const rec: RequestRecord = {
    id: `REQ-${1001 + s.requests.length}`,
    status: "open",
    clientName: String(body.clientName ?? ""),
    company: String(body.company ?? ""),
    contactEmail: String(body.contactEmail ?? ""),
    known,
    fields: cleanFields(body.fields),
    answers: {},
    context: body.context && typeof body.context === "object" ? (body.context as Record<string, unknown>) : undefined,
    createdAt: new Date().toISOString(),
  };
  s.requests.push(rec);
  return rec;
}

/** Store answers, mark submitted, drop a note in the Trace HQ inbox. Returns null if unknown or already submitted. */
export function submitRequest(s: SandboxState, id: string, raw: Record<string, unknown>): RequestRecord | null {
  const rec = s.requests.find((r) => r.id === id);
  if (!rec || rec.status === "submitted") return null;
  const answers: Record<string, string | boolean> = {};
  for (const f of rec.fields) {
    const v = raw[f.id];
    if (f.type === "toggle") answers[f.id] = v === true || v === "on" || v === "true" || v === "yes";
    else if (v !== undefined && v !== null && String(v).trim() !== "") answers[f.id] = String(v).trim();
  }
  rec.answers = answers;
  rec.status = "submitted";
  rec.submittedAt = new Date().toISOString();
  const who = rec.clientName || rec.contactEmail || "Client";
  const lines = rec.fields.map((f) => `- ${f.label}: ${answers[f.id] === true ? "yes" : answers[f.id] === false ? "no" : answers[f.id] ?? "(blank)"}`);
  s.inbox.unshift({
    id: `msg_${rec.id}`,
    from: rec.contactEmail || "client@unknown.test",
    fromName: who,
    to: "events@steepstudio.test",
    subject: `${who} submitted ${rec.id}`,
    body: `${who}${rec.company ? ` (${rec.company})` : ""} filled in request form ${rec.id}:\n\n${lines.join("\n")}`,
    receivedAt: rec.submittedAt,
    read: false,
  });
  return rec;
}
