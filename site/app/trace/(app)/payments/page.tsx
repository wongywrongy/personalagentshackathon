import { Empty, PageHeader } from "@/components/common";
import { fmtDateTime, money, round2 } from "@/lib/domain";
import { getState } from "@/lib/store";

export const metadata = { title: "Payments" };

export default async function Page() {
  const s = await getState();
  const rows = [...s.payments].sort((a, b) => b.paidAt.localeCompare(a.paidAt));
  const total = round2(rows.reduce((t, p) => t + p.amount, 0));
  return (
    <>
      <PageHeader title="Payments" sub={<>Synced from the Visa ending {s.primitive.savedCard.last4}. Total <span id="payments-total">{money(total)}</span>.</>} />
      <div className="card">
        {rows.length === 0 ? <Empty>No payments yet.</Empty> : (
          <table className="table" id="payments-table">
            <thead><tr><th>Paid</th><th>Payee</th><th>Invoice</th><th>Receipt</th><th>Method</th><th className="num">Amount</th></tr></thead>
            <tbody>
              {rows.map((p) => (
                <tr key={p.id} id={`payment-${p.receipt}`}>
                  <td className="text-muted">{fmtDateTime(p.paidAt)}</td>
                  <td className="font-medium">{p.payee}</td>
                  <td className="font-mono text-[13px]">{p.invoiceNumber}</td>
                  <td className="font-mono text-[13px]">{p.receipt}</td>
                  <td className="text-muted">{p.method}</td>
                  <td className="num font-medium">{money(p.amount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}
