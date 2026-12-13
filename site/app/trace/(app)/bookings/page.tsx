import Link from "next/link";
import { Empty, PageHeader, Status } from "@/components/common";
import { RowLink, SelectField } from "@/components/ui";
import { fmtDate, fmtTime, packageLabel } from "@/lib/domain";
import { getState } from "@/lib/store";
import { BOOKING_STATUSES } from "@/lib/types";

export const metadata = { title: "Bookings" };

export default async function Page({ searchParams }: PageProps<"/trace/bookings">) {
  const sp = await searchParams;
  const q = String(sp.q ?? "").trim().toLowerCase();
  const status = String(sp.status ?? "all");
  const s = await getState();
  const rows = s.bookings
    .filter((b) => status === "all" || b.status === status)
    .filter((b) => !q || [b.id, b.client, b.contactName, b.contactEmail, b.address].some((v) => v.toLowerCase().includes(q)))
    .sort((a, b) => b.date.localeCompare(a.date));
  return (
    <>
      <PageHeader
        title="Bookings"
        sub={`${s.bookings.filter((b) => b.status !== "Done" && b.status !== "Cancelled").length} upcoming`}
        actions={<Link href="/trace/bookings/new" className="btn btn-primary" id="new-booking">New booking</Link>}
      />
      <form method="get" className="mb-4 flex items-end gap-3" id="booking-filters" role="search">
        <div className="field w-72">
          <label htmlFor="q" className="label">Search</label>
          <input id="q" name="q" defaultValue={q} placeholder="Client, contact or booking ID" className="input" />
        </div>
        <div className="w-44">
          <SelectField id="status-filter" name="status" label="Status" defaultValue={status} items={[{ value: "all", label: "All statuses" }, ...BOOKING_STATUSES.map((v) => ({ value: v, label: v }))]} />
        </div>
        <button type="submit" className="btn" id="apply-filters">Apply</button>
      </form>
      <div className="card">
        {rows.length === 0 ? (
          <Empty>No bookings match these filters. <Link href="/trace/bookings" className="link">Clear filters</Link></Empty>
        ) : (
          <table className="table" id="bookings-table">
            <thead>
              <tr><th className="w-24">Booking</th><th>Client</th><th className="w-44">Date</th><th className="num w-24">Guests</th><th className="w-44">Package</th><th className="w-28">Status</th></tr>
            </thead>
            <tbody>
              {rows.map((b) => (
                <RowLink key={b.id} href={`/trace/bookings/${b.id}`} id={`booking-${b.id}`}>
                  <td><Link className="font-mono text-[13px] text-muted hover:text-ink" href={`/trace/bookings/${b.id}`}>{b.id}</Link></td>
                  <td>
                    <div className="font-medium">{b.client}</div>
                    <div className="text-[12px] text-muted">{b.contactName}</div>
                  </td>
                  <td>
                    {fmtDate(b.date)}
                    <div className="text-[12px] text-muted">{b.startTime ? `${fmtTime(b.startTime)}${b.endTime ? ` to ${fmtTime(b.endTime)}` : ""}` : "Time not set"}</div>
                  </td>
                  <td className="num">{b.headcount}</td>
                  <td>{packageLabel(b.package)}</td>
                  <td><Status value={b.status} /></td>
                </RowLink>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}
