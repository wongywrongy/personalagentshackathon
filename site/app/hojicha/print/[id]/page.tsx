import { notFound } from "next/navigation";
import { requireSignIn } from "@/lib/auth";
import { driveMinutes, fmtDate, fmtTime, packageLabel, STUDIO_ADDRESS } from "@/lib/domain";
import { getState } from "@/lib/store";
import { PrintButton } from "./print-button";

export const dynamic = "force-dynamic";

export default async function Page({ params }: PageProps<"/hojicha/print/[id]">) {
  await requireSignIn("hojicha");
  const { id } = await params;
  const b = (await getState()).bookings.find((x) => x.id === id);
  if (!b) notFound();
  return (
    <main className="mx-auto max-w-[720px] bg-white px-12 py-12 print:px-0" id="itinerary-document">
      <div className="no-print mb-8 flex justify-end"><PrintButton /></div>
      <div className="flex items-baseline justify-between border-b border-ink pb-4">
        <div className="text-[15px] font-semibold">Steep Studio</div>
        <div className="text-[13px] text-muted">Event itinerary · {b.id}</div>
      </div>
      <h1 className="mt-8 text-2xl font-semibold tracking-tight">{b.client}</h1>
      <p className="mt-1 text-sm text-muted">{fmtDate(b.date)} · {b.startTime ? fmtTime(b.startTime) : "Time TBC"}{b.endTime ? ` to ${fmtTime(b.endTime)}` : ""} · {b.headcount} guests · {packageLabel(b.package)}</p>
      <dl className="mt-6 grid grid-cols-2 gap-4 text-sm">
        <div><dt className="text-[12px] text-muted">Venue</dt><dd>{b.address}</dd></div>
        <div><dt className="text-[12px] text-muted">Drive from kitchen</dt><dd>{driveMinutes(b.address) ?? "–"} min from {STUDIO_ADDRESS}</dd></div>
        <div><dt className="text-[12px] text-muted">Contact</dt><dd>{b.contactName} {b.contactEmail ? `· ${b.contactEmail}` : ""}</dd></div>
      </dl>
      <h2 className="mt-10 text-sm font-semibold">Timeline</h2>
      <table className="table mt-2">
        <thead><tr><th className="!px-0">Time</th><th>Activity</th><th className="num">Duration</th><th>Notes</th></tr></thead>
        <tbody>
          {b.itinerary.map((r) => (
            <tr key={r.id}><td className="!px-0 tabular-nums">{fmtTime(r.time)}</td><td>{r.activity}</td><td className="num">{r.durationMin ? `${r.durationMin} min` : ""}</td><td>{r.notes}</td></tr>
          ))}
        </tbody>
      </table>
      <h2 className="mt-10 text-sm font-semibold">Equipment</h2>
      <ul className="mt-2 columns-2 text-sm">
        {b.checklist.map((c) => (<li key={c.id} className="py-1">{c.done ? "☑" : "☐"} {c.label}</li>))}
      </ul>
    </main>
  );
}
