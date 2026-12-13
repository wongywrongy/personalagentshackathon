import Link from "next/link";
import { Empty, Notice, PageHeader } from "@/components/common";
import { money, round2 } from "@/lib/domain";
import { getState } from "@/lib/store";
import { placeOrder, removeFromCart, updateCart } from "../../actions";

export const metadata = { title: "Cart" };

export default async function Page({ searchParams }: PageProps<"/primitive/cart">) {
  const sp = await searchParams;
  const s = await getState();
  const cat = new Map(s.primitive.catalog.map((c) => [c.sku, c]));
  const lines = s.primitive.cart.map((l) => ({ ...l, item: cat.get(l.sku)! })).filter((l) => l.item);
  const total = round2(lines.reduce((t, l) => t + l.qty * l.item.price, 0));
  return (
    <>
      <PageHeader title="Cart" />
      {sp.error === "shipDate" ? <div className="mb-4"><Notice kind="error" id="cart-error">Choose a delivery date.</Notice></div> : null}
      {lines.length === 0 ? (
        <div className="card"><Empty>Your cart is empty. <Link href="/primitive/catalog" className="link">Browse the catalog</Link></Empty></div>
      ) : (
        <div className="grid grid-cols-[1fr_320px] gap-6">
          <div className="card">
            <form action={updateCart} id="cart-form">
              <table className="table" id="cart-table">
                <thead><tr><th>Product</th><th className="num">Price</th><th className="w-28">Qty</th><th className="num">Line total</th><th className="w-20" /></tr></thead>
                <tbody>
                  {lines.map((l) => (
                    <tr key={l.sku} id={`cart-line-${l.sku}`}>
                      <td><div className="font-medium">{l.item.name}</div><div className="text-[12px] text-muted">{l.item.packSize} · {l.sku}</div></td>
                      <td className="num">{money(l.item.price)}</td>
                      <td>
                        <label htmlFor={`cart-qty-${l.sku}`} className="sr-only">Quantity of {l.item.name}</label>
                        <input id={`cart-qty-${l.sku}`} name={`qty-${l.sku}`} type="number" min={0} defaultValue={l.qty} className="input w-20" />
                      </td>
                      <td className="num font-medium">{money(round2(l.qty * l.item.price))}</td>
                      <td className="text-right">
                        <button formAction={removeFromCart.bind(null, l.sku)} className="text-[13px] text-muted hover:text-ink" aria-label={`Remove ${l.item.name}`}>Remove</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="flex justify-end border-t border-line px-4 py-3">
                <button type="submit" className="btn btn-sm" id="update-cart">Update quantities</button>
              </div>
            </form>
          </div>
          <form action={placeOrder} className="card h-fit" id="checkout-form">
            <div className="card-head"><span className="card-title">Checkout</span></div>
            <div className="flex flex-col gap-4 p-5">
              <div className="field">
                <label htmlFor="shipDate" className="label">Delivery date</label>
                <input id="shipDate" name="shipDate" type="date" required className="input" />
              </div>
              <div className="field">
                <label htmlFor="poNumber" className="label">PO number <span className="font-normal text-muted">(optional)</span></label>
                <input id="poNumber" name="poNumber" className="input" />
              </div>
              <div className="flex items-baseline justify-between border-t border-line pt-4 text-sm">
                <span className="text-muted">Order total</span>
                <span className="text-lg font-semibold tabular-nums" id="order-total">{money(total)}</span>
              </div>
              <p className="text-[12px] text-muted">Placing the order issues an invoice, due in 14 days.</p>
              <button type="submit" className="btn btn-primary w-full" id="place-order">Place order</button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}
