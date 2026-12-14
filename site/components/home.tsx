"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { HandRule, WobFilter } from "@/components/hand";
import { MatchaCup } from "@/components/matcha-cup";
import { crewLine, LANE_OF, liveReplay, StationModal, threadMessages, type Detail } from "@/components/station-modal";
import { RUN_STEPS, type Run, type RunSummary, type StepState } from "@/lib/types";


// Board geometry: 8 stations on an S-curve that ends at the cup (taller than the Threads board: no bubbles above it now).
const XS = [30, 121.4, 212.9, 304.3, 395.7, 487.1, 578.6, 670];
const Y = (i: number) => (i % 2 ? 276 : 124);
const CUP_Y = 200;
const PATH = (() => {
  let d = `M -40 ${Y(0)} L ${XS[0]} ${Y(0)}`;
  for (let i = 0; i < 7; i++) {
    const m = (XS[i] + XS[i + 1]) / 2;
    d += ` C ${m} ${Y(i)} ${m} ${Y(i + 1)} ${XS[i + 1]} ${Y(i + 1)}`;
  }
  return d + ` C 730 ${Y(7)} 740 ${CUP_Y} 792 ${CUP_Y}`;
})();
const BOARD_W = 960;
const BOARD_H = 432;
const DASH = "––";

const ICONS: React.ReactNode[] = [
  <><rect x="3" y="5.5" width="18" height="13" rx="2" /><path d="M3.5 7 L12 13 L20.5 7" /></>,
  <><rect x="5" y="3" width="14" height="18" rx="2" /><path d="M8.5 8 H15.5 M8.5 12 H15.5 M8.5 16 H12.5" /></>,
  <><rect x="5" y="3" width="14" height="18" rx="2" /><path d="M8.5 12.5 L11 15 L15.5 9.5" /></>,
  <><rect x="3.5" y="5" width="17" height="15.5" rx="2" /><path d="M3.5 10 H20.5 M8 3 V7 M16 3 V7" /></>,
  <><circle cx="6" cy="18" r="2.2" /><circle cx="18" cy="6" r="2.2" /><path d="M8 18 H14 C16.5 18 16.5 13 14 13 H10 C7.5 13 7.5 8 10 8 H15.8" /></>,
  <><rect x="3" y="6" width="18" height="12.5" rx="2" /><path d="M3 10 H21 M6.5 15 H10" /></>,
  <><circle cx="9" cy="9" r="3" /><circle cx="16.5" cy="10" r="2.4" /><path d="M3.5 19 C4.2 15.5 6.4 14 9 14 C11.6 14 13.8 15.5 14.5 19 M15 14.3 C17.6 14 19.8 15.4 20.5 18.5" /></>,
  <><path d="M6 21 V4 M6 4.5 H17.5 L15.5 8.5 L17.5 12.5 H6" /></>,
];

const money = (n: number) => `$${n.toFixed(2)}`;
const lower = (s?: string) => (s ?? "").toLowerCase();
const clock = (at: string) => new Date(at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }).toLowerCase().replace(/\s/g, "");
const who = (r: { clientName?: string; company?: string; subject?: string; threadId: string }) =>
  lower([r.clientName, r.company].filter(Boolean).join(" · ") || r.subject || r.threadId);

function statusWord(s: Pick<Run, "status" | "stoppedReason">) {
  if (s.status === "waiting on payment") return "money in · waiting on client";
  if (s.status === "stopped" && s.stoppedReason === "over cap") return "stopped · money out over $50";
  return s.status === "stopped" ? `stopped${s.stoppedReason ? ` · ${lower(s.stoppedReason)}` : ""}` : s.status;
}

function useJson<T>(url: string | null, ms: number): T | null {
  const [data, setData] = useState<T | null>(null);
  useEffect(() => {
    if (!url) return;
    let alive = true;
    const tick = async () => {
      try {
        const r = await fetch(url, { cache: "no-store" });
        if (alive && r.ok) setData(await r.json());
      } catch {}
    };
    tick();
    const t = setInterval(tick, ms);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, [url, ms]);
  return data;
}

export function Home({ initialThread, sandbox }: { initialThread?: string; sandbox: React.ReactNode }) {
  const list = useJson<RunSummary[]>("/api/runs", 2000) ?? [];
  const [picked, setPicked] = useState<string | undefined>(initialThread);
  const selected = picked ?? (list.find((r) => r.status === "running") ?? list[0])?.threadId;
  const pane = useJson<Detail>(selected ? `/api/run/${encodeURIComponent(selected)}` : null, 1000);
  const run = pane?.run && pane.run.threadId === selected ? pane.run : null;

  const pick = (id: string) => {
    setPicked(id);
    window.history.replaceState(null, "", `/?t=${encodeURIComponent(id)}`);
  };
  const running = list.filter((r) => r.status === "running").length;
  const queued = list.filter((r) => r.status === "queued").length;

  return (
    <div className="hm">
      <style>{CSS}</style>
      <WobFilter />
      <header className="hm-head">
        <div className="hm-brand">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/brand/mark.svg" alt="" width={36} height={36} />
          <span className="hm-word">matchaNotté</span>
          <span className="hm-for">matcha catering</span>
        </div>
        <div className="hm-right">
          <span className="hm-counts" id="thread-counts">
            <span className={`hm-dot ${running ? "on" : ""}`} />
            {running} running · {queued} queued · {list.length} threads
          </span>
          <details className="hm-sandbox">
            <summary>sandbox</summary>
            <div className="hm-sandbox-pop">{sandbox}</div>
          </details>
        </div>
      </header>

      <div className="hm-body">
        <aside className="hm-rail">
          <h2 className="hm-h2">client threads</h2>
          <HandRule width={340} seed={1.3} />
          <nav aria-label="Client threads" className="hm-list" id="thread-list">
            {list.map((r) => (
              <div key={r.threadId} className="hm-rowwrap">
              <a
                href={`/?t=${encodeURIComponent(r.threadId)}`}
                onClick={(e) => {
                  e.preventDefault();
                  pick(r.threadId);
                }}
                className={`hm-row ${r.threadId === selected ? "sel" : ""}`}
                data-thread={r.threadId}
                aria-current={r.threadId === selected ? "true" : undefined}
              >
                {r.threadId === selected ? <span className="hm-bar" /> : null}
                <span className="hm-row-name">{who(r)}</span>
                <span className="hm-row-sub">{r.subject ?? DASH}</span>
                <span className="hm-row-foot">
                  <span className="hm-dots">
                    {r.dots.map((d, i) => <span key={i} className={`hm-d ${d}`} />)}
                  </span>
                  <span className={`hm-st s-${r.status.replace(/ /g, "-")}`}>
                    {r.status === "running" ? <span className="hm-dot on sm" /> : null}
                    {statusWord(r)}
                  </span>
                </span>
              </a>
              <button type="button" className="hm-del" id={`delete-${r.threadId}`} aria-label={`Delete thread: ${who(r)}`} title="Delete thread"
                onClick={async () => {
                  if (!window.confirm(`Delete the thread "${who(r)}"? It disappears from this list.`)) return;
                  await fetch("/api/run", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ threadId: r.threadId, deleted: true }) });
                  if (r.threadId === selected) {
                    setPicked(undefined);
                    window.history.replaceState(null, "", "/");
                  }
                }}>×</button>
              </div>
            ))}
            {!list.length ? <p className="hm-empty">No client emails yet. When one arrives it shows up here.</p> : null}
          </nav>
        </aside>

        <main className="hm-pane">
          {run && pane ? <Pane key={run.threadId} run={run} detail={pane} /> : <EmptyPane />}
        </main>
      </div>
    </div>
  );
}

function EmptyPane() {
  return (
    <div className="hm-fade">
      <h1 className="hm-h1">one email in, job done</h1>
      <HandRule width={900} seed={2.1} />
      <p className="hm-muted" style={{ marginTop: 16 }}>Waiting for the next client email.</p>
    </div>
  );
}

function Pane({ run, detail }: { run: Run; detail: Detail }) {
  const states = run.steps.map((s) => s.state);
  const done = states.filter((s) => s === "done").length;
  const [modal, setModal] = useState<{ step: number; origin: { x: number; y: number } } | null>(null);
  const open = (step: number, el: Element) => {
    const r = el.getBoundingClientRect();
    setModal({ step, origin: { x: r.left + r.width / 2, y: r.top + r.height / 2 } });
  };
  const msgs = threadMessages(run, detail.invoice);
  const last = msgs[msgs.length - 1];
  const refused = run.guard.filter((g) => g.verdict === "refused").length;
  const skipped = run.skipped?.length ?? 0;
  const stockState = run.steps[5]?.state ?? "waiting";
  const showChip = stockState !== "waiting" || run.guard.length > 0;
  const chipText = stockState === "done" && !run.guard.length && !skipped
    ? "money out · everything in stock, nothing bought"
    : `money out ${money(run.spent)} of $${run.cap} limit · `;
  const activity = detail.activity ?? [];

  return (
    <div className="hm-fade hm-paneroot">
      <div className="hm-title">
        <h1 className="hm-h1" id="run-title">{who(run)}</h1>
        <span className={`hm-step s-${run.status.replace(/ /g, "-")}`} id="run-status">
          {statusWord(run)} · step {done} of 8
        </span>
      </div>
      <div className="hm-subject">
        {run.subject ?? DASH}
        {run.traceUrl ? <> · <a href={run.traceUrl} target="_blank" rel="noreferrer" id="run-trace">traceroot ↗</a></> : null}
        <span className="hm-hint"> · click a station for details</span>
      </div>
      <HandRule width={968} seed={2.7} />

      <button className="hm-strip" id="email-strip" onClick={(e) => open(last?.step ?? 0, e.currentTarget)} disabled={!msgs.length}>
        <span className="hm-avs">
          <span className="hm-av">{(run.clientName?.[0] ?? "C").toUpperCase()}</span>
          {msgs.some((m) => m.who === "studio") ? <span className="hm-av studio">S</span> : null}
        </span>
        <span className="hm-strip-l">email thread</span>
        <span className="hm-muted">{msgs.length} message{msgs.length === 1 ? "" : "s"}</span>
        <span className="hm-strip-t">{last ? `${last.who === "studio" ? "MatchaNotté" : lower(run.clientName?.split(" ")[0] ?? "client")}: ${last.text.replace(/\s+/g, " ")}` : DASH}</span>
        <span className="hm-strip-go">open ↗</span>
      </button>

      <Board threadId={run.threadId} states={states} done={done} onOpen={open} replays={run.replays}
        staff={detail.staffing?.crew?.length ? (
          <button className="hm-chip" id="staff-chip" onClick={(e) => open(6, e.currentTarget)}>
            {detail.staffing.crew.length} of {detail.staffing.needed ?? 2} baristas
            {detail.staffing.crew.map((c) => <span key={c.name} className="hm-chip-line">{lower(crewLine(c))}</span>)}
          </button>
        ) : null}
        chip={showChip ? (
          <button className="hm-chip" id="money-chip" onClick={(e) => open(5, e.currentTarget)}>
            {chipText}{chipText.endsWith(" · ") ? <><span className={refused ? "red" : ""}>{refused} refused</span>{skipped ? ` · ${skipped} skipped` : null}</> : null}
          </button>
        ) : null} />

      <section className="hm-sec hm-logsec">
        <div className="hm-loghead">
          <h2 className="hm-h3">activity</h2>
          {run.traceUrl ? <a href={run.traceUrl} target="_blank" rel="noreferrer" id="log-trace">open full trace ↗</a> : null}
        </div>
        <HandRule width={968} seed={3.4} />
        <div className="hm-logwrap">
          <ul className="hm-log" id="run-activity">
            {activity.map((a, i) => (
              <li key={a.at + i} className={`hm-in${a.tone ? ` t-${a.tone}` : ""}`}>
                <span className="hm-mono hm-log-at">{clock(a.at)}</span>
                <span className="hm-log-k">{lower(a.source)}</span>
                <span className="hm-log-t">{a.text}</span>
              </li>
            ))}
            {!activity.length ? <li className="hm-muted">{DASH}</li> : null}
          </ul>
        </div>
      </section>

      {modal ? <StationModal step={modal.step} origin={modal.origin} detail={detail} onClose={() => setModal(null)} /> : null}
    </div>
  );
}

/** The 8-station path and the cup. On a thread switch the line redraws quickly to that run's step. */
function Board({ threadId, states, done, onOpen, chip, staff, replays }: {
  threadId: string; states: StepState[]; done: number; onOpen: (step: number, el: Element) => void; chip: React.ReactNode; staff: React.ReactNode;
  replays: Run["replays"];
}) {
  const pathRef = useRef<SVGPathElement>(null);
  const fitRef = useRef<HTMLDivElement>(null);
  const [geo, setGeo] = useState<{ len: number; at: number[] } | null>(null);
  const [scale, setScale] = useState(1);
  const [phase, setPhase] = useState<"reset" | "fast" | "normal">("reset");

  useLayoutEffect(() => {
    // length along the path at each station, found by bisection on x
    const p = pathRef.current;
    if (!p) return;
    const len = p.getTotalLength();
    const at = XS.map((x) => {
      let lo = 0, hi = len;
      for (let i = 0; i < 30; i++) {
        const mid = (lo + hi) / 2;
        if (p.getPointAtLength(mid).x < x) lo = mid;
        else hi = mid;
      }
      return lo;
    });
    setGeo({ len, at });
  }, []);

  useEffect(() => {
    const el = fitRef.current;
    if (!el) return;
    const fit = () => setScale(Math.min(1.05, el.clientWidth / BOARD_W, Math.max(0.6, (window.innerHeight - 500) / BOARD_H)));
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    window.addEventListener("resize", fit);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", fit);
    };
  }, []);

  useEffect(() => {
    setPhase("reset");
    let r2 = 0;
    const r1 = requestAnimationFrame(() => (r2 = requestAnimationFrame(() => setPhase("fast"))));
    const t = setTimeout(() => setPhase("normal"), 700);
    return () => {
      cancelAnimationFrame(r1);
      cancelAnimationFrame(r2);
      clearTimeout(t);
    };
  }, [threadId]);

  const reached = states.reduce((m, s, i) => (s !== "waiting" ? i : m), -1);
  const allDone = states.every((s) => s === "done");
  const len = geo?.len ?? 1400;
  const drawn = allDone ? len : reached < 0 || !geo ? 0 : geo.at[reached];
  const shown = phase === "reset" ? 0 : drawn;
  const tr = phase === "reset" ? "none" : phase === "fast" ? ".6s linear" : "1.2s linear";

  return (
    <div className="hm-fit" ref={fitRef} style={{ height: BOARD_H * scale }}>
      <div className="hm-board" style={{ transform: `scale(${scale})` }}>
        <svg width="800" height={BOARD_H} viewBox={`0 0 800 ${BOARD_H}`} aria-hidden="true" className="hm-svg">
          <path d={PATH} className="hm-dots-path" ref={pathRef} />
          <path d={PATH} className="hm-ink" style={{ strokeDasharray: len, strokeDashoffset: len - shown, transition: `stroke-dashoffset ${tr}` }} />
        </svg>
        {reached >= 0 && geo ? (
          <span className="hm-trav" style={{ offsetPath: `path('${PATH}')`, offsetDistance: `${(shown / len) * 100}%`, transition: `offset-distance ${tr}` }} />
        ) : null}
        <div className="hm-divider" />
        {RUN_STEPS.map((s, i) => {
          const st = states[i];
          const x = XS[i], y = Y(i);
          return (
            <div key={s.key}>
              <span className={`hm-ring ${st}`} style={{ left: x - 34, top: y - 34 }} />
              <button className={`hm-stn ${st}`} id={`step-${s.key}`} data-state={st} style={{ left: x - 28, top: y - 28 }}
                onClick={(e) => onOpen(i, e.currentTarget)} aria-label={`${lower(s.label)}: ${st}. Open details`}>
                <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">{ICONS[i]}</svg>
              </button>
              {LANE_OF[i] && liveReplay({ replays } as Run, LANE_OF[i]) ? (
                <a className="hm-badge" href={liveReplay({ replays } as Run, LANE_OF[i])} target="_blank" rel="noreferrer"
                  style={{ left: x + 14, top: y - 34 }} title={`watch the ${LANE_OF[i]} replay`} id={`badge-${s.key}`}>▶</a>
              ) : null}
              <div className={`hm-lb ${st}`} style={{ left: x - 70, top: i % 2 ? y + 36 : y - 106 }}>
                <div className="hm-lb-name">{lower(s.label)}</div>
                <div className="hm-lb-via">{s.via}</div>
                <div className="hm-word">
                  {(["waiting", "running", "done", "failed"] as const).map((w) => (
                    <span key={w} className={`w-${w}`} style={{ opacity: st === w ? 1 : 0 }}>{w === "failed" ? "stopped" : w}</span>
                  ))}
                </div>
              </div>
            </div>
          );
        })}
        {chip ? <div className="hm-chip-wrap" style={{ left: XS[5] - 170, top: Y(5) + 102 }}>{chip}</div> : null}
        {staff ? <div className="hm-chip-wrap" style={{ left: XS[6] - 170, top: Y(6) + 40 }}>{staff}</div> : null}
        <MatchaCup progress={done / 8} height={236} className="hm-cup" />
      </div>
    </div>
  );
}

const EASE = "cubic-bezier(.2,.8,.2,1)";
const CSS = `
.hm{--ink:#1A1A1A;--hair:#ECECEC;--soft:#B9D17E;--matcha:#4F6B1F;--red:#B42318;--grey:#5C5C57;--line:#B9B7AE;--hand:var(--font-gaegu),cursive;
  position:relative;height:100vh;min-height:760px;overflow:hidden;background:#FFFFFF;color:var(--ink);
  font-family:var(--font-outfit),system-ui,sans-serif;font-weight:300;letter-spacing:.03em;font-size:15px}
.hm *{box-sizing:border-box}
.hm a{color:var(--ink)}
.hm-mono{font-family:var(--font-geist-mono),ui-monospace,Menlo,monospace;letter-spacing:0}
.hm-muted{color:var(--grey)}
.hm-head{height:76px;padding:0 64px;display:flex;align-items:center;justify-content:space-between;max-width:1440px;margin:0 auto}
.hm-brand{display:flex;align-items:center;gap:12px}
.hm-word{font-family:var(--hand);font-size:30px;letter-spacing:.06em}
.hm-for{font-size:13px;color:var(--grey);margin-left:6px}
.hm-right{display:flex;align-items:center;gap:24px}
.hm-counts{font-family:var(--hand);font-size:18px;color:var(--grey);display:flex;align-items:center;gap:8px}
.hm-dot{width:8px;height:8px;border-radius:50%;background:var(--hair);display:inline-block}
.hm-dot.on{background:var(--matcha);animation:hm-pulse 1.6s infinite}
.hm-dot.sm{width:7px;height:7px;margin-right:6px}
.hm-sandbox{position:relative;font-size:13px}
.hm-sandbox summary{cursor:pointer;color:var(--grey);font-family:var(--hand);font-size:18px;list-style:none}
.hm-sandbox-pop{position:absolute;right:0;top:30px;z-index:20;width:760px;max-height:80vh;overflow:auto;background:#fff;border:1.5px solid var(--ink);border-radius:14px;padding:8px 20px 20px;letter-spacing:0;font-weight:400}
.hm-body{display:grid;grid-template-columns:340px 1fr;gap:0 56px;padding:0 64px;max-width:1440px;margin:0 auto;height:calc(100% - 76px)}
.hm-rail{min-height:0;display:flex;flex-direction:column;border-right:1px solid var(--hair);padding-right:0;margin-right:-28px}
.hm-h2{margin:0 0 4px;font-family:var(--hand);font-weight:400;font-size:28px;letter-spacing:.04em}
.hm-list{margin-top:8px;overflow:auto;min-height:0;padding-right:28px;margin-right:-1px}
.hm-row{display:block;text-decoration:none;padding:14px 16px 14px 18px;border-top:1px solid var(--hair);position:relative;transition:background .2s}
.hm-row:hover{background:#FAFCF5}
.hm-rowwrap{position:relative}
.hm-del{position:absolute;top:10px;right:8px;width:26px;height:26px;border:1px solid var(--hair);border-radius:50%;background:#fff;color:#7a7f72;font-size:16px;line-height:1;cursor:pointer;opacity:0;transition:opacity .15s}
.hm-rowwrap:hover .hm-del,.hm-del:focus-visible{opacity:1}
.hm-del:hover{color:#a33;border-color:#a33}
@media (hover:none){.hm-del{opacity:1}}
.hm-row.sel{background:#F6F9EE}
.hm-bar{position:absolute;left:0;top:10px;bottom:10px;width:4px;border-radius:2px;background:var(--soft);border:1px solid var(--ink)}
.hm-row-name{display:block;font-family:var(--hand);font-size:22px;letter-spacing:.03em;line-height:24px;overflow-wrap:anywhere}
.hm-row-sub{font-size:15px;line-height:20px;color:var(--grey);margin-top:2px;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow-wrap:anywhere}
.hm-row-foot{display:flex;justify-content:space-between;align-items:center;margin-top:8px}
.hm-dots{display:flex;gap:4px}
.hm-d{width:9px;height:9px;border-radius:50%;border:1.3px solid var(--ink);background:#fff}
.hm-d.done{background:var(--soft)}
.hm-d.running{background:#fff;box-shadow:0 0 0 2px rgba(110,143,47,.3)}
.hm-d.failed{border-color:var(--red);box-shadow:0 0 0 1.5px var(--red)}
.hm-st{font-family:var(--hand);font-size:17px;display:flex;align-items:center;color:var(--grey)}
.hm-st.s-running{color:var(--matcha)}.hm-st.s-stopped{color:var(--red)}.hm-st.s-done{color:var(--ink)}
.hm-empty{color:var(--grey);font-size:15px;padding:14px 0}
.hm-pane{min-width:0;min-height:0;overflow-y:auto;padding-left:28px;display:flex;flex-direction:column}
.hm-paneroot{flex:1 0 auto;display:flex;flex-direction:column;padding-bottom:16px}
.hm-fade{animation:hm-fade .2s ease both}
.hm-title{display:flex;align-items:baseline;justify-content:space-between;gap:16px}
.hm-h1{margin:-4px 0 0;font-family:var(--hand);font-weight:400;font-size:36px;line-height:40px;letter-spacing:.05em;min-width:0;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow-wrap:anywhere}
.hm-step{font-family:var(--hand);font-size:20px;color:var(--grey);white-space:nowrap}
.hm-step.s-running{color:var(--matcha)}.hm-step.s-stopped{color:var(--red)}.hm-step.s-done{color:var(--ink)}
.hm-subject{font-size:15px;line-height:20px;color:var(--grey);margin:2px 0 6px;overflow-wrap:anywhere}
.hm-subject a{color:var(--grey)}
.hm-hint{color:var(--grey)}
.hm-bubbles{display:grid;grid-template-columns:1fr 1fr 1fr;gap:24px;margin-top:14px}
.hm-bub-l{font-family:var(--hand);font-size:18px;color:var(--grey)}
.hm-bub-b{margin-top:4px;padding:10px 14px;border:1.6px solid var(--ink);border-radius:14px;font-size:15px;line-height:19px;min-height:70px;max-height:84px;overflow:hidden}
.hm-clamp{max-height:82px;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical}
.hm-fit{position:relative;width:100%;margin-top:18px}
.hm-board{position:absolute;left:0;top:0;width:${BOARD_W}px;height:${BOARD_H}px;transform-origin:0 0}
.hm-svg{position:absolute;left:0;top:0;overflow:visible;fill:none;stroke-linecap:round}
.hm-dots-path{stroke:var(--line);stroke-width:2;stroke-dasharray:2 7}
.hm-ink{stroke:var(--ink);stroke-width:2.2}
.hm-trav{position:absolute;left:0;top:0;width:16px;height:16px;border-radius:50%;background:var(--matcha);border:3px solid #fff;box-shadow:0 0 0 1.5px var(--matcha);offset-rotate:0deg;z-index:2}
.hm-divider{position:absolute;left:259px;top:0;height:330px;border-left:1px dashed var(--line)}
.hm-stn{position:absolute;padding:0;cursor:pointer;width:56px;height:56px;border-radius:50%;border:1.8px solid var(--line);background:#fff;color:var(--ink);display:flex;align-items:center;justify-content:center;z-index:1;filter:url(#wob);transition:background .45s ${EASE},color .45s ${EASE},transform .45s ${EASE}}
.hm-stn svg{fill:none;stroke:currentColor;stroke-width:1.5;stroke-linecap:round;stroke-linejoin:round}
.hm-stn:hover{transform:scale(1.06)}
.hm-stn:focus-visible{outline:2px solid var(--matcha);outline-offset:3px}
.hm-stn.running{color:var(--ink);border-color:var(--ink);transform:scale(1.1)}
.hm-stn.done{background:var(--soft);color:var(--ink);border-color:var(--ink)}
.hm-stn.failed{border-color:var(--red);color:var(--red)}
.hm-ring{position:absolute;width:68px;height:68px;border-radius:50%;border:1.5px solid var(--matcha);opacity:0}
.hm-ring.running{animation:hm-ripple 1.6s ${EASE} infinite}
.hm-lb{position:absolute;width:140px;text-align:center}
.hm-lb-name{font-family:var(--hand);font-size:24px;line-height:24px;letter-spacing:.04em;color:var(--ink);transition:color .4s}
.hm-lb.running .hm-lb-name,.hm-lb.done .hm-lb-name,.hm-lb.failed .hm-lb-name{color:var(--ink)}
.hm-lb-via{font-size:12px;color:var(--grey);margin-top:4px}
.hm-word{position:relative;height:18px;margin-top:2px;font-family:var(--hand);font-size:16px}
.hm-word span{position:absolute;inset:0;transition:opacity .4s ${EASE}}
.w-waiting{color:var(--grey)}.w-running{color:var(--matcha)}.w-done{color:var(--ink)}.w-failed{color:var(--red)}
.hm-cup{position:absolute!important;left:777px;top:82px}
.hm-badge{position:absolute;z-index:3;width:22px;height:22px;border-radius:50%;background:#fff;border:1.5px solid var(--ink);display:flex;align-items:center;justify-content:center;font-size:9px;text-decoration:none;color:var(--ink);padding-left:2px;transition:transform .2s,background .2s}
.hm-badge:hover{transform:scale(1.15);background:var(--soft)}
.hm-strip{display:flex;align-items:center;gap:12px;width:100%;margin:12px 0 2px;padding:8px 14px;border:1.6px solid var(--ink);border-radius:14px;background:#fff;cursor:pointer;font:inherit;letter-spacing:inherit;color:inherit;text-align:left;transition:background .2s}
.hm-strip:hover{background:#F6F9EE}
.hm-strip:disabled{cursor:default;border-color:var(--hair)}
.hm-avs{display:flex}
.hm-av{width:26px;height:26px;border-radius:50%;border:1.4px solid var(--ink);background:#fff;display:inline-flex;align-items:center;justify-content:center;font-family:var(--hand);font-size:16px}
.hm-av.studio{background:var(--soft);margin-left:-7px}
.hm-strip-l{font-family:var(--hand);font-size:19px;letter-spacing:.04em;white-space:nowrap}
.hm-strip-t{flex:1;min-width:0;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;font-size:15px;line-height:20px;overflow-wrap:anywhere}
.hm-strip-go{font-family:var(--hand);font-size:17px;color:var(--grey);white-space:nowrap}
.hm-chip-wrap{position:absolute;width:340px;display:flex;justify-content:center}
.hm-chip{font-family:var(--hand);font-size:17px;letter-spacing:.03em;color:var(--ink);background:#fff;border:1.6px solid var(--ink);border-radius:12px;padding:3px 12px;line-height:20px;text-align:center;cursor:pointer;transition:background .2s}
.hm-chip:hover{background:#F6F9EE}
.hm-chip .red{color:var(--red)}
.hm-chip-line{display:block;font-family:var(--font-outfit),system-ui,sans-serif;font-size:13px;line-height:18px;color:var(--ink)}
.hm-sections{display:flex;gap:36px;margin-top:10px;align-items:flex-start}
.hm-sec{min-width:0;margin-top:6px}
.hm-h3{margin:0 0 4px;font-family:var(--hand);font-weight:400;font-size:26px;letter-spacing:.04em}
.hm-logsec{flex:1 1 0;display:flex;flex-direction:column;margin-top:14px}
.hm-loghead{display:flex;align-items:baseline;justify-content:space-between;gap:16px}
.hm-loghead a{font-family:var(--hand);font-size:18px;color:var(--ink)}
.hm-logwrap{position:relative;flex:1 1 0;min-height:240px;display:flex;flex-direction:column}
.hm-logwrap::after{content:"";position:absolute;left:0;right:0;bottom:0;height:28px;background:linear-gradient(rgba(255,255,255,0),#fff);pointer-events:none}
.hm-log{flex:1 1 0;min-height:0;overflow-y:auto;overscroll-behavior:contain;list-style:none;margin:6px 0 0;padding:0 0 28px}
.hm-log li{display:flex;gap:14px;padding:8px 0;border-top:1px solid var(--hair);font-size:15px;line-height:21px;align-items:baseline}
.hm-log-at{flex:none;width:64px;font-size:13px;color:var(--grey)}
.hm-log-k{flex:none;width:104px;font-family:var(--hand);font-size:19px;line-height:21px;color:var(--ink)}
.hm-log-t{flex:1;min-width:0;overflow-wrap:anywhere;color:var(--ink)}
.hm-log li.t-refused .hm-log-t,.hm-log li.t-refused .hm-log-k{color:var(--red)}
.hm-log li.t-paid .hm-log-t,.hm-log li.t-paid .hm-log-k{color:var(--matcha)}
.hm-in{animation:hm-slide .45s ${EASE} both}
.hm-amt{display:flex;align-items:baseline;gap:8px;margin-top:2px}
.hm-amt .hm-mono{font-size:26px}
.hm-meter{height:12px;border-radius:6px;border:1.5px solid var(--ink);margin:2px 0 8px;overflow:hidden;filter:url(#wob)}
.hm-meter span{display:block;height:100%;background:var(--soft);transition:width 1.2s ${EASE}}
.hm-pills{display:flex;flex-direction:column;gap:5px}
.hm-pill{padding:4px 12px 5px;border:1.6px solid var(--ink);border-radius:12px;font-size:12px;animation:hm-pop .45s ${EASE} both}
.hm-pill.refused{border-color:var(--red);animation:hm-shake .7s ${EASE} both}
.hm-pill-top{display:flex;align-items:baseline;gap:8px}
.hm-pill-name{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.hm-pill-top .hm-mono{color:var(--grey);font-size:11px}
.hm-pill-top b{font-family:var(--hand);font-weight:400;font-size:17px;line-height:18px;color:var(--matcha)}
.hm-pill.refused b{color:var(--red)}
.hm-pill-why{color:var(--grey);font-size:11.5px;line-height:15px}
.hm-kv{display:flex;justify-content:space-between;gap:10px;padding:5px 0;font-size:12.5px;border-top:1px solid var(--hair)}
.hm-kv span:last-child{text-align:right;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
@keyframes hm-pulse{50%{opacity:.25}}
@keyframes hm-fade{from{opacity:0}to{opacity:1}}
@keyframes hm-ripple{0%{opacity:.5;transform:scale(1)}100%{opacity:0;transform:scale(1.9)}}
@keyframes hm-slide{from{opacity:0;transform:translateY(-10px)}to{opacity:1;transform:none}}
@keyframes hm-shake{0%{opacity:0;transform:none}15%{opacity:1;transform:translateX(-6px)}30%{transform:translateX(6px);box-shadow:0 0 0 5px rgba(180,35,24,.14)}45%{transform:translateX(-3px)}60%{transform:translateX(2px)}100%{opacity:1;transform:none;box-shadow:none}}
@keyframes hm-pop{0%{opacity:0;transform:scale(.96)}60%{opacity:1;transform:scale(1.02)}100%{opacity:1;transform:none}}
@media (prefers-reduced-motion: reduce){.hm *{animation:none!important;transition:none!important}}
`;
