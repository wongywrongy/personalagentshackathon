import Link from "next/link";
import { notFound } from "next/navigation";
import { Notice, PageHeader } from "@/components/common";
import { fmtDate, money, round2 } from "@/lib/domain";
import { getState } from "@/lib/store";

export default async function Page({ params, searchParams }: PageProps<"/primitive/orders/[id]">) {
  const { id } = await params;
  const sp = await searchParams;
  const s = await getState();
  const o = s.primitive.orders.find((x) => x.id === id);
  if (!o) notFound();
  const inv = s.primitive.invoices.find((i) => i.id === o.invoiceId)!;
  return (
    <>
      <div className="mb-4 text-[13px]"><Link href="/primitive/orders" className="text-muted hover:text-ink">Orders</Link></div>
      <PageHeader
        title={`Order ${o.id}`}
        sub={`Delivery ${fmtDate(o.shipDate)}${o.poNumber ? ` · PO ${o.poNumber}` : ""}`}
        actions={<Link href={`/primitive/invoices/${inv.id}`} className="btn btn-primary" id="view-invoice">View invoice {inv.number}</Link>}
      />
      {sp.placed ? <div className="mb-4"><Notice kind="ok" id="order-placed">Order placed. Invoice <span id="new-invoice-number">{inv.number}</span> for <span id="new-invoice-amount">{money(inv.amount)}</span> was issued.</Notice></div> : null}
      <div className="card">
        <table className="table" id="order-lines">
          <thead><tr><th>Product</th><th>SKU</th><th className="num">Qty</th><th className="num">Price</th><th className="num">Line total</th></tr></thead>
          <tbody>
            {o.lines.map((l) => (
              <tr key={l.sku}><td>{l.name}</td><td className="font-mono text-[12px] text-muted">{l.sku}</td><td className="num">{l.qty}</td><td className="num">{money(l.price)}</td><td className="num">{money(round2(l.qty * l.price))}</td></tr>
            ))}
          </tbody>
        </table>
        <div className="flex justify-end gap-3 border-t border-line px-4 py-3 text-sm"><span className="text-muted">Total</span><strong className="tabular-nums">{money(o.total)}</strong></div>
      </div>
    </>
  );
}
