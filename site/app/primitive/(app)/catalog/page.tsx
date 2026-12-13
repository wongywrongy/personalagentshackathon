import Link from "next/link";
import { Notice, PageHeader } from "@/components/common";
import { money } from "@/lib/domain";
import { getState } from "@/lib/store";
import { addToCart } from "../../actions";

export const metadata = { title: "Catalog" };

export default async function Page({ searchParams }: PageProps<"/primitive/catalog">) {
  const sp = await searchParams;
  const s = await getState();
  const added = s.primitive.catalog.find((c) => c.sku === sp.added);
  return (
    <>
      <PageHeader title="Catalog" sub="Prices are per pack and include delivery in San Francisco." />
      {added ? <div className="mb-4"><Notice kind="ok" id="added-notice">Added {added.name} to your cart. <Link href="/primitive/cart" className="link">View cart</Link></Notice></div> : null}
      {sp.error ? <div className="mb-4"><Notice kind="error">Enter a quantity of 1 or more.</Notice></div> : null}
      <div className="card">
        <table className="table" id="catalog-table">
          <thead><tr><th>Product</th><th>Pack</th><th>SKU</th><th className="num">Price</th><th className="w-56">Quantity</th></tr></thead>
          {[...new Set(s.primitive.catalog.map((c) => c.category))].map((cat) => (
          <tbody key={cat} aria-label={cat}>
            <tr className="catalog-group"><th colSpan={5} scope="colgroup">{cat}</th></tr>
            {s.primitive.catalog.filter((c) => c.category === cat).map((c) => (
              <tr key={c.sku} id={`product-${c.sku}`}>
                <td className="font-medium">{c.name}</td>
                <td className="text-muted">{c.packSize}</td>
                <td className="font-mono text-[12px] text-muted">{c.sku}</td>
                <td className="num font-medium">{money(c.price)}</td>
                <td>
                  <form action={addToCart.bind(null, c.sku)} className="flex items-center gap-2">
                    <label htmlFor={`qty-${c.sku}`} className="sr-only">Quantity of {c.name}</label>
                    <input id={`qty-${c.sku}`} name="qty" type="number" min={1} defaultValue={1} className="input w-20" />
                    <button type="submit" className="btn btn-sm" id={`add-${c.sku}`} aria-label={`Add ${c.name} to cart`}>Add to cart</button>
                  </form>
                </td>
              </tr>
            ))}
          </tbody>
          ))}
        </table>
      </div>
    </>
  );
}
