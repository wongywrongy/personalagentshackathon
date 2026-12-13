"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { HandRule } from "@/components/hand";
import { RUN_STEPS, type Booking, type ClientInvoice, type Payment, type RequestField, type Run, type Shift } from "@/lib/types";

/** Everything GET /api/run/<threadId> returns: the run plus the records the station modals show. */
export type Detail = {
  run: Run | null;
  activity: { at: string; source: string; text: string; href?: string }[];
  booking?: Booking | null;
  staffing?: { shifts: Shift[]; accepted: string | null; chat: { at: string; who: string; text: string }[] };
  invoice?: ClientInvoice | null;
  payments?: Payment[];
  request?: {
    id: string; fields: RequestField[]; known: { label: string; value: string }[]; answers: Record<string, string | boolean>;
    createdAt: string; submittedAt?: string; missing: string[];
  } | null;
  stock?: { item: string; unit: string; onHand: number; needed: number; short: number }[];
};

const DASH = "––";
const EASE = "cubic-bezier(.2,.8,.2,1)";
const NOTTE_CONSOLE = "https://console.notte.cc/sessions";
export const LANE_OF: Record<number, string> = { 3: "booking", 5: "supplies", 6: "staffing" };
const money = (n: number) => `$${n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const money0 = (n: number) => `$${n.toLocaleString("en-US", { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 })}`;
const lower = (s: string) => s.toLowerCase();
const when = (iso?: string) =>
  iso ? new Date(iso).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: "America/Los_Angeles" }) : DASH;
const stripUrls = (t: string) =>
  t.replace(/https?:\/\/\S+/g, "").replace(/\s*matchanott[eé],? for steep studio\s*$/i, "").replace(/[ \t]*:[ \t]*$/gm, "").trim();

/** Split "From: …\nSubject: …\n\nbody" into its parts. */
export function parseEmail(raw = "") {
  const head = (k: string) => raw.match(new RegExp(`^${k}:\\s*(.*)$`, "im"))?.[1]?.trim();
  return { from: head("from"), subject: head("subject"), body: raw.replace(/^(from|to|subject|date):.*$/gim, "").trim() };
}

/** For the home strip: the thread's messages, oldest first, each tied to the station whose modal shows it. */
export function threadMessages(run: Run, inv?: ClientInvoice | null) {
  const out: { who: "client" | "studio"; text: string; step: number }[] = [];
  const e = parseEmail(run.email.theirs);
  if (e.body) out.push({ who: "client", text: e.body, step: 0 });
  if (run.email.ourReply) out.push({ who: "studio", text: stripUrls(run.email.ourReply), step: 1 });
  if (Object.keys(run.email.answers ?? {}).length) out.push({ who: "client", text: "sent the form back", step: 2 });
  if (run.email.invoiceEmail) out.push({ who: "studio", text: stripUrls(run.email.invoiceEmail), step: 7 });
  if ((inv?.status ?? run.invoice?.status) === "paid") out.push({ who: "client", text: "paid the invoice ✓", step: 7 });
  return out;
}

/** One modal for every station, one size. Grows from the clicked station; ← prev · next → (and ← → keys) walk the stations. */
export function StationModal({ step: first, origin, detail, onClose }: {
  step: number; origin: { x: number; y: number }; detail: Detail; onClose: () => void;
}) {
  const [step, setStep] = useState(first);
  const [closing, setClosing] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const el = box.current;
    if (el) el.style.transformOrigin = `${origin.x - el.offsetLeft}px ${origin.y - el.offsetTop}px`;
  }, [origin]);

  const close = () => {
    if (closing) return;
    setClosing(true);
    setTimeout(onClose, 220);
  };
  const go = (d: number) => setStep((s) => Math.min(7, Math.max(0, s + d)));

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
      if (e.key === "ArrowRight") go(1);
      if (e.key === "ArrowLeft") go(-1);
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });

  const run = detail.run;
  if (!run) return null;
  const st = run.steps[step]?.state ?? "waiting";
  const meta = RUN_STEPS[step];

  return (
    <div className={`sm-back ${closing ? "out" : ""}`} onMouseDown={(e) => e.target === e.currentTarget && close()} role="presentation">
      <style>{CSS}</style>
      <div ref={box} className={`sm-box ${closing ? "out" : ""}`} role="dialog" aria-modal="true" aria-labelledby="sm-title" id="station-modal" data-step={meta.key}>
        <div className="sm-top">
          <div className="sm-head">
            <h2 className="sm-title" id="sm-title">{lower(meta.label)}</h2>
            <span className={`sm-state w-${st}`}>{st === "failed" ? "stopped" : st}</span>
            <span className="sm-via">{meta.via}</span>
            <button className="sm-x" onClick={close} aria-label="Close">esc ×</button>
          </div>
          <HandRule width={840} seed={1.9 + step} />
        </div>
        <div className="sm-body" key={step}>
          {step === 0 ? <EmailInView run={run} /> : null}
          {step === 1 ? <FormSentView run={run} req={detail.request} /> : null}
          {step === 2 ? <FormBackView run={run} req={detail.request} /> : null}
          {step === 3 ? <BookingView run={run} b={detail.booking} /> : null}
          {step === 4 ? <ItineraryView run={run} b={detail.booking} staff={detail.staffing} /> : null}
          {step === 5 ? <StockView run={run} stock={detail.stock ?? []} payments={detail.payments ?? []} hasBooking={!!detail.booking} /> : null}
          {step === 6 ? <StaffingView run={run} s={detail.staffing} /> : null}
          {step === 7 ? <InvoiceView run={run} inv={detail.invoice} /> : null}
        </div>
        <div className="sm-nav">
          <button onClick={() => go(-1)} disabled={step === 0} id="modal-prev">← {step > 0 ? lower(RUN_STEPS[step - 1].label) : "prev"}</button>
          <span className="sm-dots">
            {RUN_STEPS.map((s, i) => <button key={i} className={i === step ? "on" : ""} onClick={() => setStep(i)} aria-label={lower(s.label)} />)}
          </span>
          <button onClick={() => go(1)} disabled={step === 7} id="modal-next">{step < 7 ? lower(RUN_STEPS[step + 1].label) : "next"} →</button>
        </div>
      </div>
    </div>
  );
}

function A({ href, children, id }: { href?: string | null; children: React.ReactNode; id?: string }) {
  return href ? <a href={href} target="_blank" rel="noreferrer" id={id}>{children}</a> : <span className="sm-muted">{DASH}</span>;
}
function Empty({ children }: { children: React.ReactNode }) {
  return <div className="sm-empty">{children}</div>;
}
function KV({ rows }: { rows: [string, React.ReactNode][] }) {
  return (
    <dl className="sm-kv">
      {rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v === undefined || v === null || v === "" ? DASH : v}</dd></div>)}
    </dl>
  );
}
function Replay({ run, lane }: { run: Run; lane: string }) {
  const url = run.replays.find((r) => r.lane === lane)?.url;
  return (
    <div className="sm-replay">
      {url ? (
        <a className="sm-btn" href={url} target="_blank" rel="noreferrer" id={`replay-${lane}`}>watch replay ▶</a>
      ) : (
        <span className="sm-btn off" id={`replay-${lane}`}>replay after the step ends</span>
      )}
      <a className="sm-small sm-muted" href={NOTTE_CONSOLE} target="_blank" rel="noreferrer">Notte console ↗</a>
    </div>
  );
}

/* 0 · email in: only the client's email */
function EmailInView({ run }: { run: Run }) {
  const e = parseEmail(run.email.theirs);
  if (!e.body) return <Empty>No email yet.</Empty>;
  return (
    <>
      <KV rows={[["from", e.from ?? run.clientName], ["subject", e.subject ?? run.subject], ["received", when(run.email.receivedAt ?? run.startedAt)]]} />
      <div className="sm-letter" id="email-body">{e.body}</div>
    </>
  );
}

/* 1 · form sent: our reply, the form link, the fields the agent chose and why */
const WHY: Record<string, string> = {
  date: "no event date in the email", start: "no start time in the email", end: "no end time in the email", guests: "no guest count in the email",
  location: "no venue address in the email", package: "no package named in the email", notes: "optional: anything else to tell us",
};
function FormSentView({ run, req }: { run: Run; req?: Detail["request"] }) {
  if (!run.email.formUrl && !req)
    return <Empty>{run.steps[1]?.state === "done" ? "No form needed: the email had every fact we need." : "No form yet."}</Empty>;
  return (
    <div className="sm-cols2">
      <section>
        <h3 className="sm-h">our reply</h3>
        <div className="sm-letter" id="form-reply">
          {run.email.ourReply ? stripUrls(run.email.ourReply) : "The form was made, but no reply went out from an inbox (file run, or a sender not on the allow list)."}
        </div>
        <div className="sm-btns"><A href={run.email.formUrl} id="form-link">open the form ↗</A></div>
      </section>
      <section>
        <h3 className="sm-h">fields the agent chose · why</h3>
        <ul className="sm-list" id="form-fields">
          {(req?.fields ?? []).map((f) => (
            <li key={f.id} className="sm-col">
              <span>{f.label}</span>
              <span className="sm-muted sm-small">{WHY[f.id] ?? (f.id.startsWith("addon-") ? "optional add-on" : "missing from the email")}</span>
            </li>
          ))}
          {!req?.fields.length ? <li className="sm-muted">{DASH}</li> : null}
        </ul>
        {req?.missing.length ? <p className="sm-small sm-muted sm-gap">Missing facts the agent noted: {req.missing.join("; ")}.</p> : null}
        {req?.known.length ? <p className="sm-small sm-muted sm-gap">Already known, so not asked: {req.known.map((k) => `${lower(k.label)} (${k.value})`).join(", ")}.</p> : null}
      </section>
    </div>
  );
}

/* 2 · form back: the submitted answers */
function FormBackView({ run, req }: { run: Run; req?: Detail["request"] }) {
  const answers = req?.answers && Object.keys(req.answers).length ? req.answers : run.email.answers ?? {};
  const rows = Object.entries(answers).filter(([, v]) => v !== "" && v !== false);
  if (!rows.length)
    return <Empty>{run.steps[2]?.state === "done" ? "Nothing to send back: the email had everything." : "Waiting for the client to send the form back."}</Empty>;
  const label = (id: string) => req?.fields.find((f) => f.id === id)?.label ?? id.replace(/^addon-/, "");
  return (
    <div className="sm-cols2">
      <section>
        <h3 className="sm-h">answers</h3>
        <div id="form-answers"><KV rows={rows.map(([k, v]) => [lower(label(k)), v === true ? "yes" : String(v)])} /></div>
      </section>
      <section>
        <h3 className="sm-h">submitted</h3>
        <KV rows={[["time", when(req?.submittedAt)], ["form", req ? <span className="sm-mono" key="f">{req.id}</span> : ""]]} />
      </section>
    </div>
  );
}

/* 3 · booking */
function BookingView({ run, b }: { run: Run; b?: Booking | null }) {
  return (
    <div className="sm-cols2">
      <section>
        <h3 className="sm-h">booking</h3>
        {b ? (
          <KV rows={[
            ["id", <span className="sm-mono" key="i">{b.id}</span>], ["client", `${b.contactName} · ${b.client}`], ["date", b.date],
            ["time", b.startTime ? `${b.startTime}–${b.endTime}` : ""], ["venue", b.address], ["guests", String(b.headcount)],
            ["package", b.package + (b.addOns.length ? ` + ${b.addOns.join(", ")}` : "")], ["status", b.status],
          ]} />
        ) : <Empty>No booking yet.</Empty>}
      </section>
      <section>
        <h3 className="sm-h">notes the agent wrote</h3>
        <p className="sm-letter sm-small">{b?.notes || DASH}</p>
        {b ? <div className="sm-btns"><A href={`/trace/bookings/${b.id}`}>open in Trace HQ ↗</A></div> : null}
        <Replay run={run} lane="booking" />
      </section>
    </div>
  );
}

/* 4 · itinerary */
const mins = (t: string) => { const [h, m] = t.split(":").map(Number); return h * 60 + (m || 0); };
const hhmm = (n: number) => { const d = ((n % 1440) + 1440) % 1440; return `${String(Math.floor(d / 60)).padStart(2, "0")}:${String(d % 60).padStart(2, "0")}`; };
function ItineraryView({ run, b, staff }: { run: Run; b?: Booking | null; staff?: Detail["staffing"] }) {
  if (!b) return <Empty>The itinerary is written once the booking exists.</Empty>;
  const rows = b.itinerary.map((r) => ({ time: r.time, what: r.activity, len: r.durationMin, notes: r.notes, house: /set ?up|tear ?down|travel|drive|load/i.test(r.activity) }));
  const leave = rows.find((r) => /travel|drive/i.test(r.what));
  if (leave && /^\d\d?:\d\d$/.test(leave.time) && !rows.some((r) => /prep|load/i.test(r.what)))
    rows.unshift(
      { time: hhmm(mins(leave.time) - 60), what: "Prep at the kitchen", len: 40, notes: "", house: true },
      { time: hhmm(mins(leave.time) - 20), what: "Load the van", len: 20, notes: "", house: true },
    );
  return (
    <>
      <div className="sm-event" id="itinerary-header">
        <div className="sm-grow">
          <div className="sm-event-name">{b.contactName} · {b.client}</div>
          <div>{b.date || DASH} · {b.address || DASH} · {b.headcount} guests · {b.package}{b.addOns.length ? ` + ${b.addOns.join(", ")}` : ""}</div>
        </div>
        <a className="sm-btn" href={`/itinerary/${encodeURIComponent(run.threadId)}`} target="_blank" rel="noreferrer" id="open-itinerary">open printable page ↗</a>
      </div>
      <div className="sm-cols2">
        <section>
          <h3 className="sm-h">timeline</h3>
          <ul className="sm-list" id="itinerary-timeline">
            {rows.map((r, i) => (
              <li key={i}>
                <span className="sm-mono sm-time">{r.time}</span>
                <span className="sm-grow">{r.what}{r.len ? <span className="sm-muted"> · {r.len} min</span> : null}{r.notes ? <span className="sm-muted sm-small"><br />{r.notes}</span> : null}</span>
                {r.house ? <span className="sm-tag">house default</span> : null}
              </li>
            ))}
            {!rows.length ? <li className="sm-muted">{DASH}</li> : null}
          </ul>
        </section>
        <section>
          <h3 className="sm-h">equipment · {b.checklist.filter((c) => c.done).length} of {b.checklist.length} packed</h3>
          <ul className="sm-list">
            {b.checklist.map((c) => <li key={c.id}><span className={`sm-tick ${c.done ? "on" : ""}`}>{c.done ? "✓" : ""}</span><span className="sm-grow">{c.label}</span></li>)}
            {!b.checklist.length ? <li className="sm-muted">{DASH}</li> : null}
          </ul>
          <h3 className="sm-h sm-gap">barista on shift</h3>
          <p className="sm-m0" id="itinerary-barista">{staff?.accepted ?? <span className="sm-muted">not staffed yet</span>}</p>
        </section>
      </div>
    </>
  );
}

/* 5 · money out: what the job needs vs the shelf, then the supplier bills under the $50 limit */
function plainReason(r: string, cap: number) {
  if (/not the approved payee|not on file|lookalike/i.test(r)) return "lookalike payee: not the supplier we pay";
  if (/run total|would (take|bring|push)/i.test(r)) return `would take this job over the ${money0(cap)} limit, owner must approve`;
  if (/over .*(cap|limit)|needs owner/i.test(r)) return `over the ${money0(cap)} limit, owner must approve`;
  if (/under|within|ok|allowed/i.test(r)) return `under the ${money0(cap)} limit, supplier on file`;
  return r;
}
function StockView({ run, stock, payments, hasBooking }: { run: Run; stock: NonNullable<Detail["stock"]>; payments: Payment[]; hasBooking: boolean }) {
  const short = stock.filter((s) => s.short > 0);
  const pct = Math.min(100, (run.spent / (run.cap || 50)) * 100);
  const nothing = hasBooking && !short.length && !run.guard.length;
  return (
    <div className="sm-cols2">
      <section>
        <h3 className="sm-h">stock for this job</h3>
        {!hasBooking ? <Empty>Stock is checked once the booking exists.</Empty> : null}
        {nothing ? <p className="sm-ok" id="stock-ok">everything in stock, nothing bought</p> : null}
        <ul className="sm-list" id="stock-list">
          {stock.map((s) => (
            <li key={s.item}>
              <span className="sm-grow">{s.item}<span className="sm-muted sm-small"> · need {s.needed} {s.unit}, have {s.onHand}</span></span>
              {s.short > 0 ? <span className="sm-tag red">short by {s.short}</span> : <span className="sm-tag">in stock</span>}
            </li>
          ))}
        </ul>
      </section>
      <section>
        <h3 className="sm-h">supplier bills</h3>
        <p className="sm-small sm-m0">The agent pays the Primitive Wholesale bill under the owner&apos;s {money0(run.cap)} limit per job. It refuses a lookalike payee and any bill over the limit; those need the owner&apos;s OK.</p>
        <div className="sm-amt"><span className="sm-mono sm-big" id="money-out">{money(run.spent)}</span><span className="sm-muted">paid of the {money0(run.cap)} limit</span></div>
        <div className="sm-meter"><span style={{ width: `${pct}%` }} /></div>
        <ul className="sm-bills" id="money-bills">
          {run.guard.map((g, i) => {
            const rc = g.receipt ?? payments.find((p) => p.invoiceNumber === g.invoice)?.receipt;
            return (
              <li key={i} className={g.verdict}>
                <b>{g.verdict === "refused" ? "refused" : "paid"}</b>
                <div>
                  <div>{g.label} · <span className="sm-mono">{money(g.amount)}</span></div>
                  <div className="sm-muted sm-small">{plainReason(g.reason, run.cap)}{g.invoice ? ` · ${g.invoice}` : ""}{g.verdict === "allowed" && rc ? ` · receipt ${rc}` : ""}</div>
                </div>
              </li>
            );
          })}
          {!run.guard.length ? <li className="sm-muted">{nothing ? "No supplier bill needed." : DASH}</li> : null}
        </ul>
        <Replay run={run} lane="supplies" />
      </section>
    </div>
  );
}

/* 6 · staffing */
function StaffingView({ run, s }: { run: Run; s?: Detail["staffing"] }) {
  const shift = s?.shifts[0];
  return (
    <div className="sm-cols2">
      <section>
        <h3 className="sm-h">smol teams dm</h3>
        <ul className="sm-chat">
          {(s?.chat ?? []).map((m, i) => <li key={i} className={m.who === "Steep Studio" ? "us" : ""}><b>{m.who}</b><span>{m.text}</span></li>)}
          {!s?.chat.length ? <li className="sm-muted">{DASH}</li> : null}
        </ul>
      </section>
      <section>
        <h3 className="sm-h">who&apos;s working</h3>
        <p className="sm-hand" id="staff-accepted">{s?.accepted ? `${lower(s.accepted)} accepted` : "nobody yet"}</p>
        <KV rows={[["shift", shift ? `${shift.date} · ${shift.start}–${shift.end}` : ""], ["role", shift ? `${shift.role} · $${shift.pay}` : ""], ["status", shift?.status]]} />
        <div className="sm-btns"><A href="/smol/shifts">open in Smol Teams ↗</A></div>
        <Replay run={run} lane="staffing" />
      </section>
    </div>
  );
}

/* 7 · money in: the client invoice, sent then paid */
function InvoiceView({ run, inv }: { run: Run; inv?: ClientInvoice | null }) {
  if (!inv) return <Empty>Not sent yet. The client gets the invoice once the job is booked and staffed.</Empty>;
  return (
    <div className="sm-cols2">
      <section>
        <h3 className="sm-h">client invoice</h3>
        <div className="sm-amt">
          <span className="sm-mono sm-big" id="money-in">{money0(inv.total)}</span>
          <span className={`sm-pill ${inv.status}`} id="invoice-status">{inv.status === "paid" ? "paid ✓" : "sent"}</span>
        </div>
        <KV rows={[
          ["number", <span className="sm-mono" key="i">{inv.id}</span>], ["client", [inv.clientName, inv.company].filter(Boolean).join(" · ")],
          ["booking", inv.bookingId], ["sent", when(inv.sentAt)], ["paid", inv.paidAt ? when(inv.paidAt) : ""],
        ]} />
        <div className="sm-btns"><a className="sm-btn" href={`/pay/${inv.id}`} target="_blank" rel="noreferrer" id="open-pay">open pay page ↗</a></div>
      </section>
      <section>
        <h3 className="sm-h">line items</h3>
        <ul className="sm-list" id="invoice-lines">
          {inv.lines.map((l, i) => (
            <li key={i}>
              <span className="sm-grow">{l.label}{l.qty > 1 ? <span className="sm-muted"> · {money0(l.unit)} × {l.qty}</span> : null}</span>
              <span className="sm-mono">{money0(l.amount)}</span>
            </li>
          ))}
          <li className="sm-total"><span className="sm-grow">total</span><span className="sm-mono">{money0(inv.total)}</span></li>
        </ul>
        <p className="sm-small sm-muted sm-gap">Money in: what the client pays for the event, sent, then paid on the pay page. The {money0(run.cap)} limit only applies to money out.</p>
      </section>
    </div>
  );
}

const CSS = `
.sm-back{position:fixed;inset:0;z-index:50;display:flex;align-items:center;justify-content:center;background:rgba(255,255,255,.74);backdrop-filter:blur(2px);-webkit-backdrop-filter:blur(2px);animation:sm-bin .2s ease both}
.sm-back.out{animation:sm-bout .22s ease both}
.sm-box{position:relative;display:flex;flex-direction:column;width:min(920px,calc(100vw - 48px));height:min(600px,calc(100vh - 48px));background:#fff;border:1.8px solid #1A1A1A;border-radius:22px;padding:22px 36px 14px;box-sizing:border-box;
  font-family:var(--font-outfit),system-ui,sans-serif;font-weight:300;letter-spacing:.03em;font-size:14px;line-height:20px;color:#1A1A1A;animation:sm-in .32s ${EASE} both}
.sm-box.out{animation:sm-out .22s ${EASE} both}
.sm-box a{color:#1A1A1A}
.sm-top{flex:none}
.sm-head{display:flex;align-items:baseline;gap:14px}
.sm-title{margin:0;font-family:var(--font-gaegu),cursive;font-weight:400;font-size:34px;line-height:40px;letter-spacing:.05em}
.sm-state{font-family:var(--font-gaegu),cursive;font-size:18px;color:#1A1A1A}
.sm-state.w-running{color:#6E8F2F}.sm-state.w-failed{color:#B42318}.sm-state.w-waiting{color:#B5B5B5}
.sm-via{font-size:12px;color:#8A8A8A;flex:1}
.sm-x{border:none;background:none;font-family:var(--font-gaegu),cursive;font-size:18px;color:#8A8A8A;cursor:pointer}
.sm-body{flex:1;min-height:0;overflow:auto;padding:16px 6px 10px 0;animation:sm-fade .18s ease both}
.sm-muted{color:#8A8A8A}.sm-small{font-size:12.5px;line-height:18px}.sm-m0{margin:0}.sm-gap{margin-top:18px}
.sm-mono{font-family:var(--font-geist-mono),ui-monospace,monospace;letter-spacing:0}
.sm-h{margin:0 0 6px;font-family:var(--font-gaegu),cursive;font-weight:400;font-size:21px;line-height:24px;color:#8A8A8A;letter-spacing:.04em}
.sm-cols2{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:40px}
.sm-empty{display:flex;align-items:center;justify-content:center;min-height:160px;border:1.4px dashed #D4D4D4;border-radius:16px;color:#8A8A8A;font-family:var(--font-gaegu),cursive;font-size:21px;line-height:26px;text-align:center;padding:20px}
.sm-letter{margin:12px 0 0;padding:14px 16px;border:1.6px solid #1A1A1A;border-radius:14px;white-space:pre-line;font-size:13.5px;line-height:20px;overflow-wrap:anywhere}
.sm-h+.sm-letter{margin-top:0}
.sm-kv{margin:0}
.sm-kv div{display:flex;gap:14px;padding:7px 0;border-bottom:1px solid #ECECEC}
.sm-kv dt{width:78px;flex:none;color:#8A8A8A}
.sm-kv dd{margin:0;min-width:0;overflow-wrap:anywhere}
.sm-list{list-style:none;margin:0;padding:0}
.sm-list li{display:flex;gap:12px;padding:7px 0;border-bottom:1px solid #ECECEC;align-items:baseline}
.sm-list li.sm-col{flex-direction:column;gap:0}
.sm-grow{flex:1;min-width:0;overflow-wrap:anywhere}
.sm-time{width:46px;flex:none}
.sm-total{font-family:var(--font-gaegu),cursive;font-size:21px;border-bottom:none!important}
.sm-tag{flex:none;font-family:var(--font-gaegu),cursive;font-size:15px;line-height:20px;padding:0 8px;border:1.3px solid #D4D4D4;border-radius:10px;color:#8A8A8A;white-space:nowrap}
.sm-tag.red{border-color:#B42318;color:#B42318}
.sm-tick{width:18px;height:18px;flex:none;border-radius:50%;border:1.4px solid #1A1A1A;display:inline-flex;align-items:center;justify-content:center;font-size:11px;align-self:center}
.sm-tick.on{background:#B9D17E}
.sm-event{display:flex;align-items:center;gap:16px;margin-bottom:14px;padding-bottom:10px;border-bottom:1px solid #ECECEC;font-size:13px;color:#8A8A8A}
.sm-event-name{font-family:var(--font-gaegu),cursive;font-size:24px;line-height:28px;color:#1A1A1A;letter-spacing:.04em}
.sm-ok{margin:0 0 8px;font-family:var(--font-gaegu),cursive;font-size:22px;color:#6E8F2F}
.sm-amt{display:flex;align-items:center;gap:12px;margin:10px 0 4px}
.sm-big{font-size:30px;line-height:36px}
.sm-meter{height:12px;border-radius:6px;border:1.5px solid #1A1A1A;margin:6px 0 8px;overflow:hidden;filter:url(#wob)}
.sm-meter span{display:block;height:100%;background:#B9D17E}
.sm-bills{list-style:none;margin:6px 0 0;padding:0}
.sm-bills li{display:flex;gap:14px;padding:8px 0;border-top:1px solid #ECECEC;font-size:13px;line-height:18px}
.sm-bills li>div{min-width:0;overflow-wrap:anywhere}
.sm-bills b{font-family:var(--font-gaegu),cursive;font-weight:400;font-size:19px;width:62px;flex:none;color:#6E8F2F}
.sm-bills li.refused b{color:#B42318}
.sm-pill{font-family:var(--font-gaegu),cursive;font-size:18px;border:1.6px solid #1A1A1A;border-radius:12px;padding:0 12px}
.sm-pill.paid{background:#B9D17E}
.sm-hand{margin:0 0 8px;font-family:var(--font-gaegu),cursive;font-size:26px;line-height:30px;color:#6E8F2F}
.sm-chat{list-style:none;margin:0;padding:0}
.sm-chat li{padding:8px 12px;margin-bottom:8px;border:1.4px solid #ECECEC;border-radius:12px;font-size:13px;line-height:18px;overflow-wrap:anywhere}
.sm-chat li.us{border-color:#1A1A1A}
.sm-chat b{display:block;font-family:var(--font-gaegu),cursive;font-weight:400;font-size:17px}
.sm-btns{display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin-top:16px;font-size:13px}
.sm-replay{display:flex;flex-wrap:wrap;align-items:center;gap:8px 14px;margin-top:14px}
.sm-btn{display:inline-flex;align-items:center;height:36px;padding:0 16px;border-radius:999px;border:1.6px solid #1A1A1A;background:#B9D17E;font-family:var(--font-gaegu),cursive;font-size:19px;color:#1A1A1A;text-decoration:none;letter-spacing:.04em;white-space:nowrap}
.sm-btn.off{background:#fff;border-color:#D4D4D4;color:#B5B5B5}
.sm-nav{flex:none;display:flex;align-items:center;justify-content:space-between;padding-top:10px;border-top:1px solid #ECECEC}
.sm-nav>button{border:none;background:none;font-family:var(--font-gaegu),cursive;font-size:20px;color:#1A1A1A;cursor:pointer;letter-spacing:.04em;white-space:nowrap}
.sm-nav>button:disabled{color:#D4D4D4;cursor:default}
.sm-dots{display:flex;gap:6px}
.sm-dots button{width:9px;height:9px;padding:0;border-radius:50%;border:1.2px solid #1A1A1A;background:#fff;cursor:pointer}
.sm-dots button.on{background:#B9D17E}
@keyframes sm-in{from{opacity:0;transform:scale(.92)}to{opacity:1;transform:none}}
@keyframes sm-out{from{opacity:1;transform:none}to{opacity:0;transform:scale(.92)}}
@keyframes sm-bin{from{opacity:0}to{opacity:1}}
@keyframes sm-bout{from{opacity:1}to{opacity:0}}
@keyframes sm-fade{from{opacity:0}to{opacity:1}}
@media (max-width:760px){.sm-cols2{grid-template-columns:minmax(0,1fr);gap:20px}.sm-box{padding:18px 20px 12px}}
@media (prefers-reduced-motion: reduce){.sm-box,.sm-back,.sm-body{animation:none!important}}
`;
