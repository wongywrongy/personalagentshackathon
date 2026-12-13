import { Notice, PageHeader, Status } from "@/components/common";
import { SelectField } from "@/components/ui";
import { fmtDate, fmtTime, money } from "@/lib/domain";
import { EVENT_DATE } from "@/lib/seed";
import { getState } from "@/lib/store";
import { postShift } from "../../actions";

export const metadata = { title: "Shifts" };

function weekOf(d: string) {
  const t = new Date(`${d}T12:00:00Z`);
  const monday = new Date(t.getTime() - ((t.getUTCDay() + 6) % 7) * 864e5);
  return Array.from({ length: 7 }, (_, i) => new Date(monday.getTime() + i * 864e5).toISOString().slice(0, 10));
}

export default async function Page({ searchParams }: PageProps<"/shiftboard/shifts">) {
  const sp = await searchParams;
  const anchor = /^\d{4}-\d{2}-\d{2}$/.test(String(sp.week)) ? String(sp.week) : EVENT_DATE;
  const days = weekOf(anchor);
  const s = await getState();
  const team = new Map(s.shiftboard.team.map((t) => [t.id, t]));
  const prev = new Date(Date.parse(`${days[0]}T12:00:00Z`) - 7 * 864e5).toISOString().slice(0, 10);
  const next = new Date(Date.parse(`${days[0]}T12:00:00Z`) + 7 * 864e5).toISOString().slice(0, 10);
  const shifts = [...s.shiftboard.shifts].sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start));
  return (
    <div className="px-10 py-8">
      <PageHeader title="Shifts" sub={`Week of ${fmtDate(days[0])}`} actions={<><a className="btn btn-sm" href={`?week=${prev}`} id="prev-week">Previous week</a><a className="btn btn-sm" href={`?week=${next}`} id="next-week">Next week</a></>} />
      {sp.posted ? <div className="mb-4"><Notice kind="ok" id="shift-posted">Shift posted.</Notice></div> : null}
      {sp.error ? <div className="mb-4"><Notice kind="error">Fill in date, start, end, role and pay.</Notice></div> : null}

      <div className="card mb-8 grid grid-cols-7 divide-x divide-line" id="week-grid">
        {days.map((d) => (
          <div key={d} className="min-h-32 p-3" data-date={d}>
            <div className="mb-2 text-[12px] font-medium text-muted">{fmtDate(d).split(",").slice(0, 2).join(",")}</div>
            {shifts.filter((x) => x.date === d).map((x) => (
              <div key={x.id} className="mb-2 rounded-md border border-line p-2 text-[12px]" id={`grid-${x.id}`}>
                <div className="font-medium">{fmtTime(x.start)} to {fmtTime(x.end)}</div>
                <div className="text-muted">{x.role}</div>
                <div className="mt-1">{x.assignee ? team.get(x.assignee)?.name : "Open"}</div>
              </div>
            ))}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-[1fr_340px] gap-6">
        <div className="card h-fit">
          <div className="card-head"><span className="card-title">All shifts</span></div>
          <table className="table" id="shifts-table">
            <thead><tr><th>When</th><th>Role</th><th>Booking</th><th>Assignee</th><th className="num">Pay</th><th>Status</th></tr></thead>
            <tbody>
              {shifts.map((x) => (
                <tr key={x.id} id={`shift-${x.id}`} data-booking={x.bookingRef}>
                  <td>{fmtDate(x.date)}<div className="text-[12px] text-muted">{fmtTime(x.start)} to {fmtTime(x.end)}</div></td>
                  <td>{x.role}<div className="text-[12px] text-muted">{x.location}</div></td>
                  <td className="font-mono text-[13px]">{x.bookingRef}</td>
                  <td>{x.assignee ? team.get(x.assignee)?.name : <span className="text-muted">Unassigned</span>}</td>
                  <td className="num">{money(x.pay)}</td>
                  <td><Status value={x.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <form action={postShift} className="card h-fit" id="post-shift-form">
          <div className="card-head"><span className="card-title">Post a shift</span></div>
          <div className="flex flex-col gap-4 p-5">
            <div className="field"><label htmlFor="shift-date" className="label">Date</label><input id="shift-date" name="date" type="date" required className="input" /></div>
            <div className="grid grid-cols-2 gap-3">
              <div className="field"><label htmlFor="shift-start" className="label">Start</label><input id="shift-start" name="start" type="time" required className="input" /></div>
              <div className="field"><label htmlFor="shift-end" className="label">End</label><input id="shift-end" name="end" type="time" required className="input" /></div>
            </div>
            <SelectField id="shift-role" name="role" label="Role" required defaultValue="Barista" items={["Lead barista", "Barista", "Setup crew"].map((v) => ({ value: v, label: v }))} />
            <div className="field"><label htmlFor="shift-location" className="label">Location</label><input id="shift-location" name="location" className="input" /></div>
            <div className="grid grid-cols-2 gap-3">
              <div className="field"><label htmlFor="shift-pay" className="label">Pay (USD)</label><input id="shift-pay" name="pay" type="number" min={0} step="1" required className="input" /></div>
              <div className="field"><label htmlFor="shift-booking" className="label">Booking ref</label><input id="shift-booking" name="bookingRef" placeholder="BK-1042" className="input" /></div>
            </div>
            <SelectField id="shift-assignee" name="assignee" label="Offer to" defaultValue="" items={[{ value: "", label: "Leave open" }, ...s.shiftboard.team.map((t) => ({ value: t.id, label: t.name }))]} />
            <button type="submit" className="btn btn-primary" id="post-shift">Post shift</button>
          </div>
        </form>
      </div>
    </div>
  );
}
