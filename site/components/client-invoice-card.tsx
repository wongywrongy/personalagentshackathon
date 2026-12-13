import { DocCard, day } from "@/components/doc-card";
import type { ClientInvoice } from "@/lib/types";

/** The client invoice as a document: used in the "money in" modal and on /pay/<id>. Values from state only. */
export function ClientInvoiceCard({ inv, eventDate, foot }: { inv: ClientInvoice; eventDate?: string | null; foot?: React.ReactNode }) {
  const subtotal = inv.lines.reduce((t, l) => t + l.amount, 0);
  return (
    <DocCard kind="invoice" number={inv.id} status={inv.status === "paid" ? "paid" : "sent"} pillId="invoice-status"
      parties={[
        { label: "from", lines: ["Steep Studio", "matcha catering"] },
        { label: "bill to", lines: [inv.clientName, inv.company, inv.contactEmail] },
      ]}
      dates={[{ label: "issued", value: day(inv.sentAt) }, { label: "event", value: day(eventDate) }, { label: "paid", value: day(inv.paidAt) }]}
      lines={inv.lines.map((l) => ({ item: l.label, qty: l.qty, unit: l.unit, amount: l.amount }))} linesId="invoice-lines"
      totals={[{ label: "subtotal", value: subtotal }, { label: "total", value: inv.total, strong: true }]}
      totalId="invoice-total" foot={foot} />
  );
}
