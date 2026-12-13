"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { HandRule } from "@/components/hand";
import { RUN_STEPS, type Booking, type ClientInvoice, type Payment, type Run, type Shift } from "@/lib/types";

/** Everything GET /api/run/<threadId> returns: the run plus the records the station modals show. */
export type Detail = {
  run: Run | null;
  activity: { at: string; source: string; text: string; href?: string }[];
  booking?: Booking | null;
  staffing?: { shifts: Shift[]; accepted: string | null; chat: { at: string; who: string; text: string }[] };
  invoice?: ClientInvoice | null;
  payments?: Payment[];
};

const DASH = "––";
const EASE = "cubic-bezier(.2,.8,.2,1)";
const money = (n: number) => `$${n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const money0 = (n: number) => `$${n.toLocaleString("en-US", { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 })}`;
const lower = (s: string) => s.toLowerCase();
const MONEY = new Set([5, 7]);
const title = (i: number) => (MONEY.has(i) ? "money for this job" : i <= 2 ? "the email thread" : lower(RUN_STEPS[i].label));

export type Msg = { id: string; who: "client" | "studio"; label: string; body: React.ReactNode; text: string };

/** The client email thread, oldest first: their email, our form reply, their answers, our invoice email, payment. */
export function threadMessages(run: Run, inv?: ClientInvoice | null): Msg[] {
  const out: Msg[] = [];
  const theirs = (run.email.theirs ?? "").replace(/^(from|to|subject|date):.*$/gim, "").trim();
  const name = run.clientName?.split(" ")[0] ?? "client";
  if (theirs) out.push({ id: "msg-email", who: "client", label: `${name.toLowerCase()} · their email`, text: theirs, body: <p className="sm-pre">{theirs}</p> });
  if (run.email.formUrl) {
    const t = (run.email.ourReply ?? "").replace(/https?:\/\/\S+/g, "").replace(/\s*matchanott[eé],? for steep studio\s*$/i, "").trim();
    out.push({
      id: "msg-reply", who: "studio", label: run.email.ourReply ? "steep studio · our reply" : "steep studio · form (not emailed)", text: t || "A few quick details",
      body: <><p className="sm-pre">{t || "Form ready; no reply was sent from an inbox."}</p><a href={run.email.formUrl} target="_blank" rel="noreferrer">steep studio form ↗</a></>,
    });
  }
  const answers = Object.entries(run.email.answers ?? {}).filter(([, v]) => v !== "" && v !== false);
  if (answers.length)
    out.push({
      id: "msg-answers", who: "client", label: `${name.toLowerCase()} · form answers`, text: answers.map(([k, v]) => `${k} ${v}`).join(" · "),
      body: <dl className="sm-kv">{answers.map(([k, v]) => <div key={k}><dt>{k.replace(/^addon-/, "")}</dt><dd>{v === true ? "yes" : String(v)}</dd></div>)}</dl>,
    });
  const pay = run.invoice?.url ?? (inv ? `/pay/${inv.id}` : undefined);
  if (pay) {
    const total = inv?.total ?? run.invoice?.total ?? 0;
    const t = (run.email.invoiceEmail ?? "").replace(/https?:\/\/\S+/g, "").replace(/\s*matchanott[eé],? for steep studio\s*$/i, "").replace(/[:\s]+$/gm, "").trim();
    out.push({
      id: "msg-invoice", who: "studio", label: run.email.invoiceEmail ? "steep studio · invoice email" : "steep studio · invoice (not emailed)", text: t || `Invoice ${money0(total)}`,
      body: <>
        <p className="sm-pre">{t || `Your matcha bar is booked and staffed. Invoice ${money0(total)}.`}</p>
        <div className="sm-links" style={{ marginTop: 4 }}>
          <a href={pay} target="_blank" rel="noreferrer">pay {money0(total)} ↗</a>
          {run.itineraryUrl ? <a href={run.itineraryUrl} target="_blank" rel="noreferrer">your itinerary ↗</a> : null}
        </div>
      </>,
    });
  }
  const paid = (inv?.status ?? run.invoice?.status) === "paid";
  if (paid) out.push({ id: "msg-paid", who: "client", label: `${name.toLowerCase()} · payment`, text: "paid ✓", body: <span className="sm-paid">paid ✓ {inv?.paidAt ? new Date(inv.paidAt).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: "America/Los_Angeles" }) : ""}</span> });
  return out;
}

const NOTTE_CONSOLE = "https://console.notte.cc/sessions";
export const LANE_OF: Record<number, string> = { 3: "booking", 5: "supplies", 6: "staffing" };

function Replay({ run, lane }: { run: Run; lane: string }) {
  const url = run.replays.find((r) => r.lane === lane)?.url;
  return (
    <div className="sm-replay">
      {url ? (
        <a className="sm-play" href={url} target="_blank" rel="noreferrer" id={`replay-${lane}`}>watch replay ▶</a>
      ) : (
        <span className="sm-play off" id={`replay-${lane}`}>replay after the step ends</span>
      )}
      <a className="sm-muted sm-small" href={NOTTE_CONSOLE} target="_blank" rel="noreferrer">Notte console ↗</a>
    </div>
  );
}

/** One modal for every station. Grows from the clicked station; ← prev · next → walks the stations. */
export function StationModal({ step: first, origin, detail, onClose, focus }: {
  step: number; origin: { x: number; y: number }; detail: Detail; onClose: () => void; focus?: string;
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

  return (
    <div className={`sm-back ${closing ? "out" : ""}`} onMouseDown={(e) => e.target === e.currentTarget && close()} role="presentation">
      <style>{CSS}</style>
      <div ref={box} className={`sm ${closing ? "out" : ""}`} role="dialog" aria-modal="true" aria-labelledby="sm-title" id="station-modal">
        <div className="sm-head">
          <h2 className="sm-title" id="sm-title">{title(step)}</h2>
          <button className="sm-x" onClick={close} aria-label="Close">esc ×</button>
        </div>
        <HandRule width={840} seed={1.9 + step} />
        <div className="sm-from">
          opened from &ldquo;{lower(RUN_STEPS[step].label)}&rdquo; · <span className={`w-${st}`}>{st === "failed" ? "stopped" : st}</span>
          {MONEY.has(step) ? ` · same view from “${step === 5 ? "invoice" : "buy supplies"}”` : ""}
        </div>
        <div className="sm-body" key={MONEY.has(step) ? "money" : step <= 2 ? "email" : step}>
          {step <= 2 ? <EmailView run={run} inv={detail.invoice} focus={focus ?? ["msg-email", "msg-reply", "msg-answers"][step]} /> : null}
          {step === 3 ? <BookingView run={run} b={detail.booking} /> : null}
          {step === 4 ? <ItineraryView run={run} b={detail.booking} /> : null}
          {MONEY.has(step) ? <MoneyView run={run} inv={detail.invoice} payments={detail.payments ?? []} /> : null}
          {step === 6 ? <StaffingView run={run} s={detail.staffing} /> : null}
        </div>
        <div className="sm-nav">
          <button onClick={() => go(-1)} disabled={step === 0} id="modal-prev">← {step > 0 ? lower(RUN_STEPS[step - 1].label) : "prev"}</button>
          <span className="sm-dots">{RUN_STEPS.map((_, i) => <span key={i} className={i === step ? "on" : ""} />)}</span>
          <button onClick={() => go(1)} disabled={step === 7} id="modal-next">{step < 7 ? lower(RUN_STEPS[step + 1].label) : "next"} →</button>
        </div>
      </div>
    </div>
  );
}

function Link({ href, children, id }: { href?: string; children: React.ReactNode; id?: string }) {
  return href ? <a href={href} target="_blank" rel="noreferrer" id={id}>{children}</a> : <span className="sm-muted">{DASH}</span>;
}

function EmailView({ run, inv, focus }: { run: Run; inv?: ClientInvoice | null; focus?: string }) {
  const msgs = threadMessages(run, inv);
  const list = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = list.current?.querySelector<HTMLElement>(focus === "latest" ? ".sm-msg:last-child" : `#${focus}`) ?? null;
    if (el && list.current) list.current.scrollTo({ top: el.offsetTop - list.current.offsetTop - 8, behavior: "smooth" });
  }, [focus]);
  if (!msgs.length) return <p className="sm-muted">No email yet.</p>;
  return (
    <div className="sm-thread" ref={list} id="email-thread">
      {msgs.map((m) => (
        <div key={m.id} id={m.id} className={`sm-msg ${m.who} ${m.id === focus ? "focus" : ""}`}>
          <div className="sm-msg-l"><span className={`sm-av ${m.who}`}>{m.who === "studio" ? "S" : (run.clientName?.[0] ?? "C").toUpperCase()}</span>{m.label}</div>
          <div className="sm-msg-b">{m.body}</div>
        </div>
      ))}
    </div>
  );
}

function BookingView({ run, b }: { run: Run; b?: Booking | null }) {
  if (!b) return <><p className="sm-muted">No booking yet.</p><Replay run={run} lane="booking" /></>;
  const rows: [string, React.ReactNode][] = [
    ["booking", <span className="sm-mono" key="i">{b.id}</span>],
    ["client", `${b.contactName} · ${b.client}`],
    ["when", `${b.date} · ${b.startTime}–${b.endTime}`],
    ["where", b.address],
    ["guests", String(b.headcount)],
    ["package", b.package + (b.addOns.length ? ` + ${b.addOns.join(", ")}` : "")],
    ["status", b.status],
  ];
  return (
    <div className="sm-cols2">
      <dl className="sm-kv sm-rows">{rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
      <div>
        <h3 className="sm-h">notes</h3>
        <p className="sm-pre sm-small">{b.notes || DASH}</p>
        <div className="sm-links"><Link href={`/trace/bookings/${b.id}`}>open in Trace HQ ↗</Link></div>
        <Replay run={run} lane="booking" />
      </div>
    </div>
  );
}

function ItineraryView({ run, b }: { run: Run; b?: Booking | null }) {
  if (!b) return <p className="sm-muted">No booking yet.</p>;
  return (
    <div className="sm-cols2">
      <div>
        <h3 className="sm-h">timeline · {b.date}</h3>
        <ul className="sm-list">
          {b.itinerary.map((r) => (
            <li key={r.id}><span className="sm-mono">{r.time}</span><span>{r.activity}{r.notes ? <span className="sm-muted"> · {r.notes}</span> : null}</span></li>
          ))}
          {!b.itinerary.length ? <li className="sm-muted">{DASH}</li> : null}
        </ul>
      </div>
      <div>
        <h3 className="sm-h">checklist · {b.checklist.filter((c) => c.done).length} of {b.checklist.length} packed</h3>
        <ul className="sm-list">
          {b.checklist.map((c) => (
            <li key={c.id}><span className={`sm-tick ${c.done ? "on" : ""}`}>{c.done ? "✓" : ""}</span><span>{c.label}</span></li>
          ))}
        </ul>
        <div className="sm-btns">
          <a className="sm-btn" href={`/itinerary/${encodeURIComponent(run.threadId)}`} target="_blank" rel="noreferrer" id="open-itinerary">open itinerary ↗</a>
          <a className="sm-btn ghost" href={`/itinerary/${encodeURIComponent(run.threadId)}?print=1`} target="_blank" rel="noreferrer" id="download-itinerary">download PDF</a>
        </div>
        <div className="sm-links"><Link href={`/trace/bookings/${b.id}`}>open in Trace HQ ↗</Link></div>
      </div>
    </div>
  );
}

function MoneyView({ run, inv, payments }: { run: Run; inv?: ClientInvoice | null; payments: Payment[] }) {
  const pct = Math.min(100, (run.spent / (run.cap || 50)) * 100);
  const total = inv?.total ?? run.invoice?.total;
  const status = inv?.status ?? run.invoice?.status;
  const line = inv?.lines[0];
  return (
    <div className="sm-cols2 sm-money">
      <section>
        <h3 className="sm-eyebrow">money out · supplies bought for this job</h3>
        <div className="sm-big sm-mono" id="money-out">{money(run.spent)}</div>
        <div className="sm-muted">of the owner&apos;s {money0(run.cap)} limit per job</div>
        <div className="sm-meter"><span style={{ width: `${pct}%` }} /></div>
        <div className="sm-muted sm-small">restock from Primitive Wholesale · every bill checked by spend_guard</div>
        <ul className="sm-bills" id="money-bills">
          {run.guard.map((g, i) => {
            const rc = g.receipt ?? payments.find((p) => p.invoiceNumber === g.invoice)?.receipt;
            return (
              <li key={i} className={g.verdict}>
                <b>{g.verdict === "refused" ? "refused" : "paid"}</b>
                <div>
                  <div>{g.label} · <span className="sm-mono">{money(g.amount)}</span></div>
                  <div className="sm-muted sm-small">{g.reason}{g.verdict === "allowed" && rc ? ` · receipt ${rc}` : ""}{g.invoice ? ` · ${g.invoice}` : ""}</div>
                </div>
              </li>
            );
          })}
          {!run.guard.length ? <li className="sm-muted">No supplier bills yet.</li> : null}
        </ul>
      </section>
      <section>
        <h3 className="sm-eyebrow">money in · client invoice</h3>
        <div className="sm-in">
          <span className="sm-big sm-mono" id="money-in">{total != null ? money0(total) : DASH}</span>
          {status ? <span className={`sm-pill ${status}`} id="invoice-status">{status === "paid" ? "paid ✓" : "sent"}</span> : null}
        </div>
        <div className="sm-muted">{line ? `${lower(line.label)} · ${money0(line.unit)} × ${line.qty} guests` : "sent after staffing"}</div>
        {inv && inv.lines.length > 1 ? (
          <ul className="sm-list">{inv.lines.slice(1).map((l, i) => <li key={i}><span>{l.label}</span><span className="sm-mono">{money0(l.amount)}</span></li>)}</ul>
        ) : null}
        <div className="sm-small sm-muted" style={{ marginTop: 10 }}>emailed after staffing · paid on the pay page</div>
        {total != null ? (
          <div className="sm-kept">kept after supplies: <span className="sm-mono">{money(total - run.spent)}</span></div>
        ) : null}
        {inv ? <div className="sm-links"><Link href={`/pay/${inv.id}`}>client pay page ↗</Link></div> : null}
      </section>
      <div className="sm-foot">
        <Replay run={run} lane="supplies" />
        <Link href={run.traceUrl}>traceroot span ↗</Link>
        <Link href="/primitive/invoices">open in primitive wholesale ↗</Link>
      </div>
    </div>
  );
}

function StaffingView({ run, s }: { run: Run; s?: Detail["staffing"] }) {
  const shift = s?.shifts[0];
  return (
    <div className="sm-cols2">
      <div>
        <h3 className="sm-h">smol teams dm</h3>
        <ul className="sm-chat">
          {(s?.chat ?? []).map((m, i) => (
            <li key={i} className={m.who === "Steep Studio" ? "us" : ""}><b>{m.who}</b><span>{m.text}</span></li>
          ))}
          {!s?.chat.length ? <li className="sm-muted">{DASH}</li> : null}
        </ul>
      </div>
      <div>
        <h3 className="sm-h">who&apos;s working</h3>
        <div className="sm-big-hand" id="staff-accepted">{s?.accepted ? `${lower(s.accepted)} accepted` : "nobody yet"}</div>
        {shift ? (
          <dl className="sm-kv sm-rows">
            <div><dt>shift</dt><dd>{shift.date} · {shift.start}–{shift.end}</dd></div>
            <div><dt>role</dt><dd>{shift.role} · ${shift.pay}</dd></div>
            <div><dt>status</dt><dd>{shift.status}</dd></div>
          </dl>
        ) : null}
        <div className="sm-links"><Link href="/smol/shifts">open in Smol Teams ↗</Link></div>
        <Replay run={run} lane="staffing" />
      </div>
    </div>
  );
}

const CSS = `
.sm-back{position:fixed;inset:0;z-index:50;display:flex;align-items:center;justify-content:center;background:rgba(255,255,255,.74);backdrop-filter:blur(2px);-webkit-backdrop-filter:blur(2px);animation:sm-bin .2s ease both}
.sm-back.out{animation:sm-bout .22s ease both}
.sm{position:relative;width:min(920px,calc(100vw - 64px));max-height:calc(100vh - 64px);overflow:auto;background:#fff;border:1.8px solid #1A1A1A;border-radius:22px;padding:26px 36px 20px;
  font-family:var(--font-outfit),system-ui,sans-serif;font-weight:300;letter-spacing:.03em;font-size:14px;color:#1A1A1A;animation:sm-in .32s ${EASE} both}
.sm.out{animation:sm-out .22s ${EASE} both}
.sm a{color:#1A1A1A}
.sm-head{display:flex;align-items:baseline;justify-content:space-between}
.sm-title{margin:0;font-family:var(--font-gaegu),cursive;font-weight:400;font-size:36px;letter-spacing:.05em}
.sm-x{border:none;background:none;font-family:var(--font-gaegu),cursive;font-size:18px;color:#8A8A8A;cursor:pointer}
.sm-from{font-size:12px;color:#8A8A8A;margin:6px 0 18px}
.sm-from .w-running{color:#6E8F2F}.sm-from .w-failed{color:#B42318}.sm-from .w-done{color:#1A1A1A}
.sm-body{animation:sm-fade .18s ease both;min-height:340px}
.sm-muted{color:#8A8A8A}.sm-small{font-size:12.5px;line-height:18px}
.sm-mono{font-family:var(--font-geist-mono),ui-monospace,monospace;letter-spacing:0}
.sm-h{margin:0 0 6px;font-family:var(--font-gaegu),cursive;font-weight:400;font-size:21px;color:#8A8A8A;letter-spacing:.04em}
.sm-eyebrow{margin:0 0 4px;font-family:var(--font-gaegu),cursive;font-weight:400;font-size:20px;letter-spacing:.04em;color:#8A8A8A}
.sm-cols3{display:grid;grid-template-columns:repeat(3,1fr);gap:22px}
.sm-cols2{display:grid;grid-template-columns:1fr 1fr;gap:40px}
.sm-bubble{border:1.6px solid #1A1A1A;border-radius:14px;padding:12px 14px;font-size:13px;line-height:19px;min-height:120px}
.sm-scroll{max-height:260px;overflow:auto;white-space:pre-line}
.sm-pre{white-space:pre-line;margin:0 0 8px}
.sm-kv{margin:0}.sm-kv div{display:flex;gap:10px;padding:3px 0}.sm-kv dt{width:70px;flex:none;color:#8A8A8A}.sm-kv dd{margin:0;min-width:0}
.sm-rows div{padding:8px 0;border-bottom:1px solid #ECECEC}
.sm-links{display:flex;flex-wrap:wrap;gap:8px 18px;margin-top:16px;font-size:13px}
.sm-list{list-style:none;margin:0;padding:0}
.sm-list li{display:flex;gap:12px;padding:7px 0;border-bottom:1px solid #ECECEC;font-size:13px;align-items:baseline}
.sm-list .sm-mono{width:52px;flex:none}
.sm-tick{width:18px;height:18px;flex:none;border-radius:50%;border:1.4px solid #1A1A1A;display:inline-flex;align-items:center;justify-content:center;font-size:11px;align-self:center}
.sm-tick.on{background:#B9D17E}
.sm-big{font-size:34px;line-height:40px}
.sm-big-hand{font-family:var(--font-gaegu),cursive;font-size:28px;color:#6E8F2F;margin-bottom:6px}
.sm-meter{height:12px;border-radius:6px;border:1.5px solid #1A1A1A;margin:8px 0 8px;overflow:hidden;filter:url(#wob)}
.sm-meter span{display:block;height:100%;background:#B9D17E}
.sm-bills{list-style:none;margin:12px 0 0;padding:0}
.sm-bills li{display:flex;gap:14px;padding:9px 0;border-top:1px solid #ECECEC;font-size:13px;line-height:18px}
.sm-bills b{font-family:var(--font-gaegu),cursive;font-weight:400;font-size:19px;width:62px;flex:none;color:#6E8F2F}
.sm-bills li.refused b{color:#B42318}
.sm-in{display:flex;align-items:center;gap:14px}
.sm-pill{font-family:var(--font-gaegu),cursive;font-size:18px;border:1.6px solid #1A1A1A;border-radius:12px;padding:0 12px}
.sm-pill.paid{background:#B9D17E}
.sm-kept{margin-top:18px;font-family:var(--font-gaegu),cursive;font-size:22px}
.sm-kept .sm-mono{font-size:18px}
.sm-thread{max-height:min(440px,calc(100vh - 300px));overflow:auto;display:flex;flex-direction:column;gap:12px;padding:2px 4px 8px 2px}
.sm-msg{max-width:78%;border:1.6px solid #1A1A1A;border-radius:16px;padding:10px 14px;transition:box-shadow .3s}
.sm-msg.studio{align-self:flex-end;background:#F6F9EE}
.sm-msg.focus{box-shadow:0 0 0 4px rgba(185,209,126,.55)}
.sm-msg-l{display:flex;align-items:center;gap:8px;font-family:var(--font-gaegu),cursive;font-size:17px;color:#8A8A8A;margin-bottom:4px}
.sm-msg-b{font-size:13px;line-height:19px}
.sm-av{width:24px;height:24px;border-radius:50%;border:1.4px solid #1A1A1A;display:inline-flex;align-items:center;justify-content:center;font-family:var(--font-gaegu),cursive;font-size:15px;color:#1A1A1A;background:#fff}
.sm-av.studio{background:#B9D17E}
.sm-paid{font-family:var(--font-gaegu),cursive;font-size:22px;color:#6E8F2F}
.sm-replay{display:flex;align-items:center;gap:14px;margin-top:16px}
.sm-play{display:inline-flex;align-items:center;height:36px;padding:0 16px;border-radius:999px;border:1.6px solid #1A1A1A;background:#B9D17E;font-family:var(--font-gaegu),cursive;font-size:19px;color:#1A1A1A;text-decoration:none;letter-spacing:.04em}
.sm-play.off{background:#fff;border-color:#D4D4D4;color:#B5B5B5}
.sm-btns{display:flex;gap:10px;margin-top:18px}
.sm-btn{display:inline-flex;align-items:center;height:36px;padding:0 16px;border-radius:999px;border:1.6px solid #1A1A1A;background:#B9D17E;font-family:var(--font-gaegu),cursive;font-size:19px;color:#1A1A1A;text-decoration:none}
.sm-btn.ghost{background:#fff}
.sm-foot .sm-replay{margin-top:0}
.sm-foot{grid-column:1/-1;display:flex;align-items:center;gap:22px;padding-top:12px;border-top:1px solid #ECECEC;font-size:13px}
.sm-chat{list-style:none;margin:0;padding:0;max-height:300px;overflow:auto}
.sm-chat li{padding:8px 12px;margin-bottom:8px;border:1.4px solid #ECECEC;border-radius:12px;font-size:13px;line-height:18px}
.sm-chat li.us{border-color:#1A1A1A}
.sm-chat b{display:block;font-family:var(--font-gaegu),cursive;font-weight:400;font-size:17px}
.sm-nav{display:flex;align-items:center;justify-content:space-between;margin-top:20px;padding-top:12px;border-top:1px solid #ECECEC}
.sm-nav button{border:none;background:none;font-family:var(--font-gaegu),cursive;font-size:20px;color:#1A1A1A;cursor:pointer;letter-spacing:.04em}
.sm-nav button:disabled{color:#D4D4D4;cursor:default}
.sm-dots{display:flex;gap:6px}.sm-dots span{width:7px;height:7px;border-radius:50%;border:1.2px solid #1A1A1A}.sm-dots span.on{background:#B9D17E}
@keyframes sm-in{from{opacity:0;transform:scale(.92)}to{opacity:1;transform:none}}
@keyframes sm-out{from{opacity:1;transform:none}to{opacity:0;transform:scale(.92)}}
@keyframes sm-bin{from{opacity:0}to{opacity:1}}
@keyframes sm-bout{from{opacity:1}to{opacity:0}}
@keyframes sm-fade{from{opacity:0}to{opacity:1}}
@media (prefers-reduced-motion: reduce){.sm,.sm-back,.sm-body{animation:none!important}}
`;
