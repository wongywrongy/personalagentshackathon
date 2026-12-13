import { PageHeader } from "@/components/common";
import { SelectField } from "@/components/ui";
import { fmtDate, money, needed, round2, shortfall } from "@/lib/domain";
import { getState } from "@/lib/store";

export const metadata = { title: "Inventory" };

export default async function Page({ searchParams }: PageProps<"/trace/inventory">) {
  const sp = await searchParams;
  const s = await getState();
  const upcoming = s.bookings.filter((b) => b.status !== "Done" && b.status !== "Cancelled").sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const booking = s.bookings.find((b) => b.id === sp.booking) ?? upcoming[0];
  const price = new Map(s.primitive.catalog.map((c) => [c.sku, c.price]));
  const rows = s.inventory.map((i) => ({ ...i, need: booking ? needed(i, booking.headcount) : 0, short: booking ? shortfall(i, booking.headcount) : 0 }));
  const estimate = round2(rows.reduce((t, r) => t + r.short * (price.get(r.supplierSku) ?? 0), 0));
  return (
    <>
      <PageHeader title="Inventory" sub="Stock on hand at the kitchen. Needs are calculated from the booking's guest count." />
      <form method="get" className="mb-4 flex items-end gap-3" id="inventory-booking-form">
        <div className="w-96">
          <SelectField
            id="plan-booking"
            name="booking"
            label="Plan for booking"
            defaultValue={booking?.id}
            items={upcoming.map((b) => ({ value: b.id, label: `${b.id} · ${b.client} · ${fmtDate(b.date)} · ${b.headcount} guests` }))}
          />
        </div>
        <button type="submit" className="btn" id="apply-booking">Apply</button>
      </form>
      <div className="card">
        <table className="table" id="inventory-table">
          <thead>
            <tr>
              <th>Item</th><th>Unit</th><th className="num">On hand</th><th className="num">Par</th>
              <th className="num">Needed for {booking?.id ?? "booking"}</th><th className="num">Shortfall</th><th>Supplier SKU</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.sku} id={`inventory-${r.sku}`} data-shortfall={r.short}>
                <td className="font-medium">{r.item}</td>
                <td className="text-muted">{r.unit}</td>
                <td className="num">{r.onHand}</td>
                <td className="num text-muted">{r.par}</td>
                <td className="num">{r.need}</td>
                <td className={`num ${r.short > 0 ? "font-semibold text-[#8a2a24]" : "text-muted"}`}>{r.short}</td>
                <td className="font-mono text-[12px] text-muted">{r.supplierSku}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="flex items-center justify-between border-t border-line px-4 py-3 text-sm">
          <span className="text-muted">Supplier: Primitive Wholesale Inc.</span>
          <span>Estimated reorder cost <strong className="ml-1 tabular-nums" id="reorder-estimate">{money(estimate)}</strong></span>
        </div>
      </div>
    </>
  );
}
