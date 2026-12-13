import type { ClientInvoice, SandboxState } from "./types";

export function createInvoice(s: SandboxState, b: Record<string, unknown>): ClientInvoice {
  const lines = (Array.isArray(b.lines) ? b.lines : []).map((l: Record<string, unknown>) => {
    const qty = Number(l.qty ?? 1), unit = Number(l.unit ?? 0);
    return { label: String(l.label ?? "Item"), qty, unit, amount: Number(l.amount ?? qty * unit) };
  });
  const inv: ClientInvoice = {
    id: `INV-C-${1001 + s.clientInvoices.length}`,
    threadId: b.threadId ? String(b.threadId) : undefined,
    clientName: String(b.clientName ?? ""),
    company: b.company ? String(b.company) : undefined,
    contactEmail: String(b.contactEmail ?? ""),
    bookingId: b.bookingId ? String(b.bookingId) : undefined,
    lines,
    total: Number(b.total ?? lines.reduce((t, l) => t + l.amount, 0)),
    status: "sent",
    sentAt: new Date().toISOString(),
  };
  s.clientInvoices.push(inv);
  return inv;
}

/** Simulated payment: no card involved. Returns null if unknown. */
export function payInvoice(s: SandboxState, id: string): ClientInvoice | null {
  const inv = s.clientInvoices.find((i) => i.id === id);
  if (!inv) return null;
  if (inv.status !== "paid") Object.assign(inv, { status: "paid", paidAt: new Date().toISOString() });
  return inv;
}

export const usd0 = (n: number) => `$${n.toLocaleString("en-US", { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 })}`;
