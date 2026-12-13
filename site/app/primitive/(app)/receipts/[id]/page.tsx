import Link from "next/link";
import { notFound } from "next/navigation";
import { fmtDateTime, money } from "@/lib/domain";
import { getState } from "@/lib/store";

export const metadata = { title: "Payment receipt" };

export default async function Page({ params }: PageProps<"/primitive/receipts/[id]">) {
  const { id } = await params;
  const s = await getState();
  const p = s.payments.find((x) => x.id === id);
  if (!p) notFound();
  return (
    <div className="mx-auto max-w-lg">
      <div className="card" id="receipt">
        <div className="flex flex-col items-center border-b border-line px-6 pt-8 pb-6 text-center">
          <svg viewBox="0 0 52 52" className="scale-in size-14" aria-hidden="true">
            <circle cx="26" cy="26" r="24" fill="#e6f4ea" />
            <path d="M15 27l7 7 15-15" fill="none" stroke="#15803d" strokeWidth="4" strokeLinecap="square" className="check-draw" />
          </svg>
          <div className="mt-4 text-[11px] font-semibold uppercase tracking-[0.08em] text-muted">Payment received</div>
          <div className="mt-1 text-[32px] font-semibold tabular-nums"><span id="receipt-amount" className="pop inline-block">{money(p.amount)}</span></div>
        </div>
        <dl className="stagger grid grid-cols-[150px_1fr] gap-y-3 px-6 py-5 text-sm">
          <dt className="text-muted">Confirmation number</dt><dd className="font-mono font-semibold" id="receipt-number">{p.receipt}</dd>
          <dt className="text-muted">Payee</dt><dd id="receipt-payee">{p.payee}</dd>
          <dt className="text-muted">Invoice</dt><dd className="font-mono" id="receipt-invoice">{p.invoiceNumber}</dd>
          <dt className="text-muted">Paid with</dt><dd>{p.method}</dd>
          <dt className="text-muted">Date</dt><dd id="receipt-time" data-iso={p.paidAt}>{fmtDateTime(p.paidAt)} PT</dd>
        </dl>
        <div className="flex justify-between border-t border-line px-6 py-4 text-sm">
          <Link href="/primitive/invoices" className="link">Back to invoices</Link>
          <span className="text-muted">A copy was sent to {s.rules.approvalEmail}</span>
        </div>
      </div>
    </div>
  );
}
