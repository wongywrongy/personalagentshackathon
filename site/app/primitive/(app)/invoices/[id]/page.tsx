import Link from "next/link";
import { notFound } from "next/navigation";
import { Notice, PageHeader, Status } from "@/components/common";
import { fmtDate, money } from "@/lib/domain";
import { getState } from "@/lib/store";
import { payInvoice } from "../../../actions";
import { PayForm } from "./pay-form";

const ERRORS: Record<string, string> = {
  amount: "The amount must equal the balance due.",
  paid: "This invoice is already paid.",
  method: "Choose a payment method.",
  notfound: "Invoice not found.",
};

export default async function Page({ params, searchParams }: PageProps<"/primitive/invoices/[id]">) {
  const { id } = await params;
  const sp = await searchParams;
  const s = await getState();
  const inv = s.primitive.invoices.find((i) => i.id === id);
  if (!inv) notFound();
  const card = `${s.primitive.savedCard.brand} ending ${s.primitive.savedCard.last4}`;
  const partner = inv.payee !== "Primitive Wholesale Inc.";
  return (
    <>
      <div className="mb-4 text-[13px]"><Link href="/primitive/invoices" className="text-muted hover:text-ink">Invoices</Link></div>
      <PageHeader title={`Invoice ${inv.number}`} sub={`Issued ${fmtDate(inv.issued)} · Due ${fmtDate(inv.due)}`} actions={<Status value={inv.status} />} />
      {sp.error ? <div className="mb-4"><Notice kind="error" id="pay-error">{ERRORS[String(sp.error)] ?? "Payment failed."}</Notice></div> : null}
      <div className="grid grid-cols-[1fr_360px] gap-6">
        <div className="card">
          <dl className="grid grid-cols-2 gap-x-6 gap-y-4 p-6 text-sm" id="invoice-details">
            <div><dt className="text-[12px] text-muted">Bill from</dt><dd className="font-medium" id="invoice-payee">{inv.payee}</dd>{partner ? <dd className="mt-0.5 text-[12px] text-muted">Partner seller, billed through Primitive Wholesale</dd> : null}</div>
            <div><dt className="text-[12px] text-muted">Bill to</dt><dd>Steep Studio LLC · Acct 88-1042</dd></div>
            <div><dt className="text-[12px] text-muted">Remit to</dt><dd id="invoice-remit">{inv.remitTo}</dd></div>
            <div><dt className="text-[12px] text-muted">Order</dt><dd>{inv.orderId ? <Link className="link" href={`/primitive/orders/${inv.orderId}`}>{inv.orderId}</Link> : "None"}</dd></div>
            <div className="col-span-2"><dt className="text-[12px] text-muted">Description</dt><dd id="invoice-description">{inv.description}</dd></div>
          </dl>
          <div className="flex items-baseline justify-between border-t border-line px-6 py-4">
            <span className="text-sm text-muted">Balance due</span>
            <span className="text-xl font-semibold tabular-nums" id="invoice-amount">{inv.status === "Paid" ? money(0) : money(inv.amount)}</span>
          </div>
        </div>
        <div className="card h-fit">
          <div className="card-head"><span className="card-title">{inv.status === "Paid" ? "Paid" : "Pay this invoice"}</span></div>
          {inv.status === "Paid" ? (
            <div className="p-5 text-sm">
              Paid in full. {inv.paymentId ? <Link className="link" href={`/primitive/receipts/${inv.paymentId}`} id="view-receipt">View receipt</Link> : null}
            </div>
          ) : (
            <PayForm action={payInvoice.bind(null, inv.id)} invoiceNumber={inv.number} payee={inv.payee} remitTo={inv.remitTo} balance={inv.amount} card={card} />
          )}
        </div>
      </div>
    </>
  );
}
