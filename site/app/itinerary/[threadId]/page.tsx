import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { HandRule } from "@/components/hand";
import { driveMinutes, fmtDate, fmtTime, packageLabel, STUDIO_ADDRESS, crewOf } from "@/lib/domain";
import { foldRuns } from "@/lib/run";
import { getState, runEvents } from "@/lib/store";
import { PrintControls } from "./print";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "MatchaNotté · event itinerary" };

/** Public, printable itinerary for one client thread (no sign-in): what the client gets with their invoice. */
export default async function Page({ params, searchParams }: PageProps<"/itinerary/[threadId]">) {
  const { threadId } = await params;
  const sp = await searchParams;
  const [s, events] = await Promise.all([getState(), runEvents()]);
  const run = foldRuns(events)[threadId];
  const b = run?.bookingId ? s.bookings.find((x) => x.id === run.bookingId) : undefined;
  if (!b) notFound();
  const team = new Map(s.smol.team.map((t) => [t.id, t]));
  const staff = s.smol.shifts.filter((x) => x.bookingRef === b.id).flatMap((x) => crewOf(x).map((id) => ({ ...x, key: `${x.id}-${id}`, who: team.get(id), assignee: id })));
  const drive = driveMinutes(b.address);

  return (
    <div className="it">
      <style>{CSS}</style>
      <main className="it-main" id="itinerary-document">
        <div className="it-top">
          <div className="it-brand">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/brand/mark.svg" alt="" width={30} height={30} />
            <span className="it-word">matchaNotté</span>
            <span className="it-muted">· event itinerary · {b.id}</span>
          </div>
          <div className="it-noprint"><PrintControls auto={sp.print === "1"} /></div>
        </div>
        <h1 className="it-h1">{b.client.toLowerCase()}</h1>
        <HandRule width={640} seed={2.9} />
        <p className="it-lead">
          {fmtDate(b.date)} · {b.startTime ? fmtTime(b.startTime) : "time TBC"}{b.endTime ? ` to ${fmtTime(b.endTime)}` : ""} · {b.headcount} guests · {packageLabel(b.package)}
        </p>
        <dl className="it-facts">
          <div><dt>venue</dt><dd>{b.address}</dd></div>
          <div><dt>contact</dt><dd>{b.contactName}{b.contactEmail ? ` · ${b.contactEmail}` : ""}</dd></div>
          <div><dt>add-ons</dt><dd>{b.addOns.length ? b.addOns.join(", ") : "none"}</dd></div>
          <div><dt>travel</dt><dd>{drive != null ? `${drive} min from our kitchen (${STUDIO_ADDRESS})` : "–"}</dd></div>
        </dl>

        <h2 className="it-h2">timeline</h2>
        <HandRule width={140} seed={4.1} />
        <table className="it-table">
          <thead><tr><th>time</th><th>what happens</th><th>length</th><th>notes</th></tr></thead>
          <tbody>
            {b.itinerary.map((r) => (
              <tr key={r.id}><td className="it-mono">{fmtTime(r.time)}</td><td>{r.activity}</td><td className="it-mono">{r.durationMin ? `${r.durationMin} min` : ""}</td><td className="it-muted">{r.notes}</td></tr>
            ))}
            {!b.itinerary.length ? <tr><td colSpan={4} className="it-muted">Timeline to follow.</td></tr> : null}
          </tbody>
        </table>

        <div className="it-cols">
          <section>
            <h2 className="it-h2">equipment</h2>
            <HandRule width={150} seed={5.3} />
            <ul className="it-list">{b.checklist.map((c) => <li key={c.id}><span className={`it-tick ${c.done ? "on" : ""}`}>{c.done ? "✓" : ""}</span>{c.label}</li>)}</ul>
          </section>
          <section>
            <h2 className="it-h2">on shift</h2>
            <HandRule width={130} seed={6.2} />
            <ul className="it-list">
              {staff.map((x) => <li key={x.key}><span className="it-tick on">✓</span>{x.who?.name ?? x.assignee} · {x.role}, {fmtTime(x.start)} to {fmtTime(x.end)}</li>)}
              {!staff.length ? <li className="it-muted">Barista to be confirmed.</li> : null}
            </ul>
            <h2 className="it-h2" style={{ marginTop: 28 }}>questions?</h2>
            <HandRule width={150} seed={7.4} />
            <p className="it-p">Reply to our email thread, or write to events@shy-colt.primitive.email.</p>
          </section>
        </div>
        <p className="it-foot">Prepared by MatchaNotté&apos;s booking assistant.</p>
      </main>
    </div>
  );
}

const CSS = `
.it{min-height:100vh;background:#fff;color:#1A1A1A;font-family:var(--font-outfit),system-ui,sans-serif;font-weight:300;letter-spacing:.03em;font-size:14px;padding:56px 64px}
.it-main{max-width:760px;margin:0 auto}
.it-top{display:flex;justify-content:space-between;align-items:center;margin-bottom:40px}
.it-brand{display:flex;align-items:center;gap:10px}
.it-word{font-family:var(--font-gaegu),cursive;font-size:28px;letter-spacing:.05em}
.it-muted{color:#8A8A8A}
.it-mono{font-family:var(--font-geist-mono),ui-monospace,monospace;letter-spacing:0;white-space:nowrap}
.it-h1{font-family:var(--font-gaegu),cursive;font-weight:400;font-size:52px;line-height:52px;letter-spacing:.05em;margin:0 0 8px}
.it-h2{font-family:var(--font-gaegu),cursive;font-weight:400;font-size:26px;letter-spacing:.04em;margin:34px 0 4px}
.it-lead{font-size:16px;margin:16px 0 18px}
.it-facts{display:grid;grid-template-columns:1fr 1fr;gap:10px 32px;margin:0}
.it-facts div{border-bottom:1px solid #ECECEC;padding:8px 0}
.it-facts dt{font-family:var(--font-gaegu),cursive;font-size:18px;color:#8A8A8A}
.it-facts dd{margin:0}
.it-table{width:100%;border-collapse:collapse;margin-top:8px}
.it-table th{text-align:left;font-family:var(--font-gaegu),cursive;font-weight:400;font-size:18px;color:#8A8A8A;padding:6px 12px 6px 0;border-bottom:1.5px solid #1A1A1A}
.it-table td{padding:9px 12px 9px 0;border-bottom:1px solid #ECECEC;vertical-align:top}
.it-cols{display:grid;grid-template-columns:1fr 1fr;gap:40px}
.it-list{list-style:none;margin:8px 0 0;padding:0}
.it-list li{display:flex;gap:10px;align-items:center;padding:6px 0;border-bottom:1px solid #ECECEC}
.it-tick{width:18px;height:18px;flex:none;border-radius:50%;border:1.4px solid #1A1A1A;display:inline-flex;align-items:center;justify-content:center;font-size:11px}
.it-tick.on{background:#B9D17E}
.it-p{margin:8px 0 0;line-height:21px}
.it-btn{height:40px;padding:0 20px;border-radius:999px;background:#B9D17E;border:1.6px solid #1A1A1A;font-family:var(--font-gaegu),cursive;font-size:20px;letter-spacing:.04em;color:#1A1A1A;cursor:pointer}
.it-foot{margin-top:48px;text-align:center;color:#8A8A8A;font-size:12px}
@media print{
  .it{padding:0}
  .it-noprint{display:none}
  .it-tick.on{-webkit-print-color-adjust:exact;print-color-adjust:exact}
  @page{margin:16mm}
}
@media (max-width:640px){.it{padding:32px 20px}.it-facts,.it-cols{grid-template-columns:1fr}}
`;
