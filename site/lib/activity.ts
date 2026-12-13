import { fmtDate, money, crewOf } from "./domain";
import type { SandboxState } from "./types";

export type Source = "Trace HQ" | "Primitive Wholesale" | "Smol Teams";
export type ActivityEvent = { at: string; source: Source; text: string; href?: string; kind: "booking" | "payment" | "order" | "shift" | "message" | "email" };

/** Everything that happened across the three apps, newest first. Seeded history is included. */
export function activityFeed(s: SandboxState, limit = 60): ActivityEvent[] {
  const ev: ActivityEvent[] = [];
  for (const m of s.inbox) ev.push({ at: m.receivedAt, source: "Trace HQ", kind: "email", text: `Email from ${m.fromName}: “${m.subject}”`, href: `/trace/inbox/${m.id}` });
  for (const b of s.bookings)
    for (const a of b.activity) ev.push({ at: a.at, source: "Trace HQ", kind: "booking", text: `${b.id} ${b.client}: ${a.text}`, href: `/trace/bookings/${b.id}` });
  for (const o of s.primitive.orders) ev.push({ at: o.placedAt, source: "Primitive Wholesale", kind: "order", text: `Order ${o.id} placed, ${money(o.total)}, delivery ${fmtDate(o.shipDate)}` });
  for (const p of s.payments) ev.push({ at: p.paidAt, source: "Primitive Wholesale", kind: "payment", text: `Paid ${p.invoiceNumber} to ${p.payee}: ${money(p.amount)}, receipt ${p.receipt}`, href: "/trace/payments" });
  const team = new Map(s.smol.team.map((t) => [t.id, t.name]));
  for (const x of s.smol.shifts)
    ev.push({ at: x.postedAt, source: "Smol Teams", kind: "shift", text: `Shift posted: ${x.role}, ${fmtDate(x.date)}${x.bookingRef ? ` for ${x.bookingRef}` : ""} (${x.status}${crewOf(x).length ? `, ${crewOf(x).map((id) => team.get(id)).join(", ")}` : ""})` });
  for (const m of s.smol.messages) {
    const ch = s.smol.channels.find((c) => c.id === m.channelId);
    const who = m.author === "manager" ? "MatchaNotté" : team.get(m.author) ?? m.author;
    const where = ch?.kind === "dm" ? (m.author === "manager" ? `to ${ch.name}` : "") : `in #${ch?.name}`;
    ev.push({ at: m.at, source: "Smol Teams", kind: "message", text: `${where ? `${who} ${where}` : who}: ${m.text}` });
  }
  for (const r of s.requests ?? []) {
    const who = r.clientName || r.contactEmail || "Client";
    ev.push({ at: r.createdAt, source: "Trace HQ", kind: "email", text: `Form ${r.id} sent to ${who}`, href: `/request/${r.id}` });
    if (r.submittedAt) ev.push({ at: r.submittedAt, source: "Trace HQ", kind: "email", text: `${who} submitted ${r.id}`, href: `/request/${r.id}` });
  }
  for (const i of s.clientInvoices ?? []) {
    ev.push({ at: i.sentAt, source: "Trace HQ", kind: "email", text: `Invoice ${i.id} sent to ${i.clientName || i.contactEmail}: ${money(i.total)}`, href: `/pay/${i.id}` });
    if (i.paidAt) ev.push({ at: i.paidAt, source: "Trace HQ", kind: "payment", text: `Client paid invoice ${money(i.total)}`, href: `/pay/${i.id}` });
  }
  return ev.sort((a, b) => b.at.localeCompare(a.at)).slice(0, limit);
}
