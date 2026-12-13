import Link from "next/link";
import { Empty, PageHeader } from "@/components/common";
import { fmtDate, fmtDateTime, money } from "@/lib/domain";
import { getState } from "@/lib/store";

export const metadata = { title: "Orders" };

export default async function Page() {
  const s = await getState();
  const inv = new Map(s.primitive.invoices.map((i) => [i.id, i]));
  return (
    <>
      <PageHeader title="Orders" />
      <div className="card">
        {s.primitive.orders.length === 0 ? <Empty>No orders yet.</Empty> : (
          <table className="table" id="orders-table">
            <thead><tr><th>Order</th><th>Placed</th><th>Delivery</th><th>Invoice</th><th className="num">Total</th></tr></thead>
            <tbody>
              {s.primitive.orders.map((o) => (
                <tr key={o.id} id={`order-${o.id}`}>
                  <td><Link href={`/primitive/orders/${o.id}`} className="link font-mono text-[13px]">{o.id}</Link></td>
                  <td className="text-muted">{fmtDateTime(o.placedAt)}</td>
                  <td>{fmtDate(o.shipDate)}</td>
                  <td><Link href={`/primitive/invoices/${o.invoiceId}`} className="link font-mono text-[13px]">{inv.get(o.invoiceId)?.number}</Link></td>
                  <td className="num font-medium">{money(o.total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}
