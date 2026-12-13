import Link from "next/link";
import { PageHeader } from "@/components/common";
import { fmtDate, money } from "@/lib/domain";
import { EVENT_DATE } from "@/lib/seed";
import { getState } from "@/lib/store";

export const metadata = { title: "Team" };

export default async function Page({ searchParams }: PageProps<"/shiftboard/team">) {
  const sp = await searchParams;
  const date = /^\d{4}-\d{2}-\d{2}$/.test(String(sp.date)) ? String(sp.date) : EVENT_DATE;
  const s = await getState();
  return (
    <div className="px-10 py-8">
      <PageHeader title="Team" sub={`${s.shiftboard.team.length} people`} />
      <form method="get" className="mb-4 flex items-end gap-3" id="availability-form">
        <div className="field w-52">
          <label htmlFor="availability-date" className="label">Availability on</label>
          <input id="availability-date" name="date" type="date" defaultValue={date} className="input" />
        </div>
        <button type="submit" className="btn" id="check-availability">Check</button>
      </form>
      <div className="card">
        <table className="table" id="team-table">
          <thead><tr><th>Name</th><th>Role</th><th>Skills</th><th className="num">Rate</th><th>{fmtDate(date)}</th><th className="w-28" /></tr></thead>
          <tbody>
            {s.shiftboard.team.map((t) => {
              const busy = s.shiftboard.shifts.some((x) => x.assignee === t.id && x.date === date && x.status === "Filled");
              const free = !t.unavailable.includes(date) && !busy;
              return (
                <tr key={t.id} id={`member-${t.handle}`} data-available={free ? "yes" : "no"}>
                  <td><div className="font-medium">{t.name}</div><div className="text-[12px] text-muted">@{t.handle}</div></td>
                  <td>{t.role}</td>
                  <td className="text-muted">{t.skills.join(", ")}</td>
                  <td className="num">{money(t.rate)}/hr</td>
                  <td>
                    <span className="inline-flex items-center gap-1.5 text-[13px]">
                      <span className="size-1.5 rounded-full" style={{ background: free ? "#2f7a45" : "#a4302a" }} />
                      {free ? "Available" : busy ? "Booked" : "Unavailable"}
                    </span>
                  </td>
                  <td className="text-right"><Link href={`/shiftboard/messages/dm_${t.id}`} className="btn btn-sm" id={`message-${t.handle}`}>Message</Link></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
