"use client";

import { useEffect, useRef, useState } from "react";
import { RUN_STEPS, type Run, type StepState } from "@/lib/types";

type Activity = { at: string; source: string; text: string; href?: string };
type Payload = { run: Run | null; activity: Activity[]; scenario: string };

// Board geometry (from the RunView design): 8 stations on an S-curve that ends in the cup.
const PATH =
  "M -40 118 L 30 118 C 101.4 118 101.4 232 172.9 232 C 244.3 232 244.3 118 315.7 118 C 387.1 118 387.1 232 458.6 232 C 530 232 530 118 601.4 118 C 672.9 118 672.9 232 744.3 232 C 815.7 232 815.7 118 887.1 118 C 958.6 118 958.6 232 1030 232 C 1090 232 1100 158 1152 158";
const LEN = 1564;
const OFFSET = [1494, 1301, 1109, 917, 725, 532, 340, 148]; // dashoffset with the line drawn to station i
const DIST = [4.48, 16.77, 29.07, 41.36, 53.66, 65.95, 78.25, 90.55]; // offset-distance % of station i
const XS = [30, 172.9, 315.7, 458.6, 601.4, 744.3, 887.1, 1030];
const Y = (i: number) => (i % 2 ? 232 : 118);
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
const clock = (iso: string) => new Date(iso).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
function mmss(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}

export function RunView({ dev }: { dev: boolean }) {
  const [data, setData] = useState<Payload | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [replayAt, setReplayAt] = useState<number | null>(null);
  const fitRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);

  useEffect(() => {
    // The board is drawn at 1380 px (stations + cup); shrink it to fit narrower screens.
    const el = fitRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setScale(Math.min(1, el.clientWidth / 1380)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    let alive = true;
    const tick = async () => {
      setNow(Date.now());
      try {
        const r = await fetch("/api/run", { cache: "no-store" });
        if (alive && r.ok) setData(await r.json());
      } catch {}
    };
    tick();
    const t = setInterval(tick, 1000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, []);

  const run = data?.run ?? null;
  let states: StepState[] = RUN_STEPS.map((s) => run?.steps.find((x) => x.key === s.key)?.state ?? "waiting");
  if (replayAt !== null) {
    // Dev-only replay: walk the stations again, 1.4 s each.
    const k = Math.floor((now - replayAt) / 1400);
    if (k > RUN_STEPS.length + 1) setTimeout(() => setReplayAt(null), 0);
    states = RUN_STEPS.map((_, i) => (i < k ? "done" : i === k ? "running" : "waiting"));
  }
  const reached = states.reduce((m, s, i) => (s !== "waiting" ? i : m), -1);
  const allDone = states.every((s) => s === "done");
  const doneCount = states.filter((s) => s === "done").length;
  const offset = allDone ? 0 : reached < 0 ? LEN : OFFSET[reached];
  const dist = allDone ? 100 : reached < 0 ? 0 : DIST[reached];
  const live = run?.status === "running" || replayAt !== null;
  const elapsed = run ? (run.status === "running" ? now : Date.parse(run.steps.find((s) => s.key === "done")?.at ?? "") || now) - Date.parse(run.startedAt) : 0;
  const lanes = ["booking", "supplies", "staffing"];
  const replays = [...lanes.map((l) => ({ lane: l, url: run?.replays.find((r) => r.lane === l)?.url })), ...(run?.replays.filter((r) => !lanes.includes(r.lane)) ?? [])];

  return (
    <div className="rv">
      <style>{CSS}</style>
      <div className="rv-grain" aria-hidden="true" />
      <div className="rv-wrap">
        <header className="rv-head">
          <div className="rv-brand">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/brand/mark.svg" alt="" width={36} height={36} />
            <span className="rv-name">MatchaNotté</span>
            <span className="rv-for">for Steep Studio</span>
          </div>
          <div className="rv-meta">
            <span className="rv-live" id="run-status">
              <span className={`rv-dot ${live ? "on" : ""}`} />
              {live ? "Live run" : run?.status === "done" ? "Run complete" : run?.status === "failed" ? "Run stopped" : "Idle"}
            </span>
            <span className="rv-elapsed">
              <span className="rv-bar"><span style={{ width: `${Math.min(100, (elapsed / 600000) * 100)}%` }} /></span>
              <span className="rv-mono">{run ? mmss(elapsed) : DASH}</span>
            </span>
            {dev ? (
              <button type="button" className="rv-replay" onClick={() => setReplayAt(Date.now())}>Replay</button>
            ) : null}
          </div>
        </header>

        <div className="rv-title">
          <h1 id="run-title">{run?.title || "From one email to a booked, paid, staffed job."}</h1>
          <p>{run ? "The line draws itself as the agent works. The cup fills as each step lands." : "Waiting for the next client email"}</p>
        </div>

        <div className="rv-fit" ref={fitRef} style={{ height: 376 * scale }}>
          <div className="rv-board" style={{ transform: `scale(${scale})` }}>
            <svg width="1160" height="320" viewBox="0 0 1160 320" aria-hidden="true" className="rv-svg">
              <path d={PATH} className="rv-dots" />
              <path d={PATH} className="rv-ink" style={{ strokeDasharray: LEN, strokeDashoffset: offset }} />
            </svg>
            {reached >= 0 ? <span className="rv-traveler" style={{ offsetPath: `path('${PATH}')`, offsetDistance: `${dist}%` }} /> : null}

            <div className="rv-divider" />
            <div className="rv-div-l">← client</div>
            <div className="rv-div-r">unattended from here →</div>

            {RUN_STEPS.map((s, i) => {
              const st = states[i];
              const x = XS[i], y = Y(i);
              return (
                <div key={s.key}>
                  <span className={`rv-ring ${st}`} style={{ left: x - 31, top: y - 31 }} />
                  <span className={`rv-st ${st}`} id={`step-${s.key}`} data-state={st} style={{ left: x - 26, top: y - 26 }}>
                    <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">{ICONS[i]}</svg>
                  </span>
                  <div className={`rv-lb ${st}`} style={{ left: x - 80, top: i % 2 ? 268 : 14 }}>
                    <div className="rv-lb-name"><span className="rv-mono rv-num">{String(i + 1).padStart(2, "0")}</span>{s.label}</div>
                    <div className="rv-lb-via">{s.via}</div>
                    <div className="rv-word">
                      {(["waiting", "running", "done", "failed"] as const).map((w) => (
                        <span key={w} className={`w-${w}`} style={{ opacity: st === w ? 1 : 0 }}>{w}</span>
                      ))}
                    </div>
                  </div>
                </div>
              );
            })}

            <svg width="190" height="250" viewBox="0 0 180 250" role="img" aria-label={`Progress cup, ${doneCount} of 8 steps done`} className="rv-cup">
              <defs>
                <clipPath id="rv-cupin"><path d="M22 22 H158 L141 222 C140 230 134 236 126 236 H54 C46 236 40 230 39 222 Z" /></clipPath>
              </defs>
              <g clipPath="url(#rv-cupin)">
                <g className="rv-liq" style={{ transform: `translateY(${200 - (doneCount / 8) * 172}px)` }}>
                  <g className="rv-wave">
                    <path d="M0 40 C20 30 40 30 60 40 C80 50 100 50 120 40 C140 30 160 30 180 40 C200 50 220 50 240 40 C260 30 280 30 300 40 C320 50 340 50 360 40 V320 H0 Z" fill="#4E7A2E" />
                  </g>
                </g>
              </g>
              <path d="M22 22 H158 L141 222 C140 230 134 236 126 236 H54 C46 236 40 230 39 222 Z" fill="none" stroke="#111110" strokeWidth="2.5" strokeLinejoin="round" />
              <path d="M14 22 H166" stroke="#111110" strokeWidth="2.5" strokeLinecap="round" />
              <path d="M116 22 L134 -28" stroke="#111110" strokeWidth="2.5" strokeLinecap="round" />
              <path d="M146 2 C160 -16 178 -16 182 -10 C180 6 162 12 146 2 Z M146 2 L166 -7" fill="none" stroke="#4E7A2E" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
            </svg>
          </div>
        </div>

        <div className="rv-cards">
          <section className="rv-card rv-activity">
            <h2>Activity · all apps</h2>
            <ul id="run-activity">
              {(data?.activity ?? []).slice(0, 7).map((a) => (
                <li key={a.at + a.text} className="rv-in">
                  <span className="rv-mono rv-time">{clock(a.at)}</span>
                  <span className="rv-tag">{a.source}</span>
                  <span className="rv-text">{a.href ? <a href={a.href}>{a.text}</a> : a.text}</span>
                </li>
              ))}
              {!data?.activity?.length ? <li className="rv-empty">{DASH}</li> : null}
            </ul>
          </section>

          <section className="rv-card rv-spend">
            <h2>Spend vs {money(run?.cap ?? 50).replace(".00", "")} cap</h2>
            <div className="rv-amt">
              <span className="rv-mono" id="run-spent">{run ? money(run.spent) : "$––.––"}</span>
              <span>of {money(run?.cap ?? 50)}</span>
            </div>
            <div className="rv-meter"><span style={{ width: `${run ? Math.min(100, (run.spent / (run.cap || 50)) * 100) : 0}%` }} /></div>
            <div className="rv-verdicts" id="run-guard">
              {(run?.guard ?? []).map((g, i) => (
                <div key={i} className={`rv-v ${g.verdict}`}>
                  <span className="rv-v-l">{g.label || DASH}<span className="rv-mono"> {money(g.amount)}</span></span>
                  <span className="rv-v-r">
                    <b>{g.verdict === "refused" ? "REFUSED" : "PAID"}</b>
                    <span title={g.reason}>{g.reason}</span>
                  </span>
                </div>
              ))}
              {!run?.guard?.length ? <div className="rv-empty">{DASH}</div> : null}
            </div>
          </section>

          <section className="rv-card rv-side">
            <h2>Replays + sandbox</h2>
            <Row k="traceroot trace" v={run?.traceUrl ? <a href={run.traceUrl} target="_blank" rel="noreferrer" id="run-trace">open ↗</a> : DASH} />
            {replays.map((r) => (
              <Row key={r.lane} k={`Notte · ${r.lane}`} v={r.url ? <a href={r.url} target="_blank" rel="noreferrer">open ↗</a> : DASH} />
            ))}
            <Row k="smol machine" v={run?.smol?.machineId ? <span className="rv-mono">{run.smol.machineId.slice(0, 12)}</span> : DASH} />
            <Row k="Network" v={run?.smol?.network ?? DASH} />
            <Row k="Keys" v={run?.smol?.keys ?? DASH} />
            <Row k="Model" v={run?.model ?? DASH} />
          </section>
        </div>
      </div>
    </div>
  );
}

function Row({ k, v }: { k: string; v: React.ReactNode }) {
  return (
    <div className="rv-row">
      <span>{k}</span>
      <span>{v}</span>
    </div>
  );
}

const EASE = "cubic-bezier(.2,.8,.2,1)";
const CSS = `
.rv{--paper:#F6F4EE;--ink:#111110;--matcha:#4E7A2E;--red:#B42318;--hair:#E2E0D7;--mute:#77766F;position:relative;background:var(--paper);color:var(--ink);font-family:var(--font-geist-sans),system-ui,sans-serif;min-height:100vh}
.rv *{box-sizing:border-box}
.rv a{color:var(--ink)}
.rv-mono{font-family:var(--font-geist-mono),ui-monospace,Menlo,monospace}
.rv-grain{position:fixed;inset:0;pointer-events:none;z-index:50;opacity:.22;mix-blend-mode:multiply;background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='220' height='220'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='3' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 .55 0'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E")}
.rv-wrap{max-width:1440px;margin:0 auto;padding:32px 64px 40px}
.rv-head{display:flex;align-items:center;justify-content:space-between;height:44px;gap:16px;flex-wrap:wrap}
.rv-brand{display:flex;align-items:center;gap:12px}
.rv-name{font-size:22px;font-weight:600;letter-spacing:-.02em}
.rv-for{font-size:13px;color:var(--mute);margin-left:6px}
.rv-meta{display:flex;align-items:center;gap:20px;font-size:13px}
.rv-live{display:flex;align-items:center;gap:8px}
.rv-dot{width:8px;height:8px;border-radius:50%;background:var(--hair)}
.rv-dot.on{background:var(--matcha);animation:rv-pulse 1.6s infinite}
.rv-elapsed{display:flex;align-items:center;gap:8px}
.rv-bar{position:relative;width:120px;height:2px;background:var(--hair);overflow:hidden}
.rv-bar span{position:absolute;left:0;top:0;height:2px;background:var(--ink);transition:width 1s linear}
.rv-replay{border:0;background:none;font:inherit;text-decoration:underline;cursor:pointer;color:var(--ink);padding:0}
.rv-title{margin-top:36px}
.rv-title h1{margin:0;font-size:40px;line-height:46px;font-weight:600;letter-spacing:-.04em}
.rv-title p{font-size:15px;color:var(--mute);margin:10px 0 0}
.rv-fit{position:relative;width:100%;margin-top:56px}
.rv-board{position:absolute;left:0;top:0;width:1312px;height:320px;transform-origin:0 0}
.rv-svg{position:absolute;left:0;top:0;overflow:visible;fill:none;stroke-linecap:round}
.rv-dots{stroke:#CFCCC1;stroke-width:2;stroke-dasharray:2 7}
.rv-ink{stroke:var(--ink);stroke-width:2.5;transition:stroke-dashoffset 1.2s linear}
.rv-traveler{position:absolute;left:0;top:0;width:16px;height:16px;border-radius:50%;background:var(--matcha);border:3px solid var(--paper);box-shadow:0 0 0 1.5px var(--matcha);offset-rotate:0deg;z-index:2;transition:offset-distance 1.2s linear}
.rv-divider{position:absolute;left:387px;top:-14px;height:330px;border-left:1px dashed var(--mute);opacity:.45}
.rv-div-l,.rv-div-r{position:absolute;top:-16px;font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:var(--mute)}
.rv-div-l{left:197px;width:180px;text-align:right}
.rv-div-r{left:397px}
.rv-st{position:absolute;width:52px;height:52px;border-radius:50%;border:1.5px solid var(--hair);background:#fff;color:#B9B7AE;display:flex;align-items:center;justify-content:center;z-index:1;transition:all .45s ${EASE}}
.rv-st svg{fill:none;stroke:currentColor;stroke-width:1.5;stroke-linecap:round;stroke-linejoin:round}
.rv-st.running{border-color:var(--ink);color:var(--ink);transform:scale(1.12)}
.rv-st.done{background:var(--ink);border-color:var(--ink);color:#fff}
.rv-st.failed{border-color:var(--red);color:var(--red)}
.rv-ring{position:absolute;width:62px;height:62px;border-radius:50%;border:1.5px solid var(--matcha);opacity:0}
.rv-ring.running{animation:rv-ripple 1.6s ${EASE} infinite}
.rv-lb{position:absolute;width:160px;text-align:center;color:#B9B7AE;transform:translateY(4px);transition:color .4s ${EASE},transform .4s ${EASE}}
.rv-lb.running,.rv-lb.done,.rv-lb.failed{color:var(--ink);transform:none}
.rv-lb-name{font-size:15px;font-weight:600;letter-spacing:-.01em}
.rv-num{font-size:11px;font-weight:400;color:var(--mute);margin-right:6px}
.rv-lb-via{font-size:12px;color:var(--mute);margin-top:2px}
.rv-word{position:relative;height:16px;margin-top:6px;font-size:10.5px;letter-spacing:.08em;text-transform:uppercase}
.rv-word span{position:absolute;inset:0;transition:opacity .4s ${EASE}}
.w-waiting{color:#B9B7AE}.w-running{color:var(--matcha)}.w-done{color:var(--ink)}.w-failed{color:var(--red)}
.rv-cup{position:absolute;left:1170px;top:40px;overflow:visible}
.rv-liq{transition:transform .5s ${EASE}}
.rv-wave{animation:rv-wave 2.4s linear infinite}
.rv-cards{display:flex;gap:24px;margin-top:40px;align-items:stretch;flex-wrap:wrap}
.rv-card{background:rgba(255,255,255,.7);border:1px solid var(--hair);border-radius:14px;padding:18px 20px;min-height:288px;position:relative;z-index:1}
.rv-card h2{margin:0 0 10px;font-size:11px;font-weight:600;letter-spacing:.08em;text-transform:uppercase;color:var(--mute)}
.rv-activity{flex:1;min-width:320px}
.rv-activity ul{list-style:none;margin:0;padding:0}
.rv-activity li{display:flex;gap:14px;align-items:baseline;padding:9px 0;border-top:1px solid var(--hair)}
.rv-time{font-size:11px;color:var(--mute);width:58px;flex:none}
.rv-tag{font-size:11px;letter-spacing:.06em;text-transform:uppercase;color:var(--mute);width:150px;flex:none}
.rv-text{font-size:14px;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.rv-text a{text-decoration:none}
.rv-in{animation:rv-slide .45s ${EASE} both}
.rv-empty{color:var(--mute);font-size:14px;padding:9px 0}
.rv-spend{width:380px;flex:none}
.rv-amt{display:flex;align-items:baseline;gap:8px}
.rv-amt .rv-mono{font-size:30px;font-weight:600;letter-spacing:-.03em}
.rv-amt span:last-child{color:var(--mute);font-size:14px}
.rv-meter{height:10px;border-radius:5px;background:var(--hair);margin:10px 0 12px;overflow:hidden}
.rv-meter span{display:block;height:100%;background:var(--ink);border-radius:5px;transition:width 1.2s ${EASE}}
.rv-verdicts{display:flex;flex-direction:column;gap:8px;max-height:150px;overflow:auto;padding:4px}
.rv-v{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:7px 12px;border:1px solid var(--hair);border-radius:10px;background:#fff}
.rv-v-l{font-size:13px;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.rv-v-l .rv-mono{color:var(--mute);font-size:12px}
.rv-v-r{text-align:right;min-width:0;max-width:55%}
.rv-v-r b{display:block;font-size:11px;font-weight:600;letter-spacing:.08em}
.rv-v-r span{display:block;font-size:12px;color:var(--mute);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.rv-v.refused{border-color:var(--red);animation:rv-shake .7s ${EASE} both}
.rv-v.refused b{color:var(--red)}
.rv-v.allowed{animation:rv-pop .45s ${EASE} both}
.rv-v.allowed b{color:var(--matcha)}
.rv-side{width:280px;flex:none}
.rv-row{display:flex;justify-content:space-between;gap:12px;padding:6px 0;font-size:13px;border-top:1px solid var(--hair)}
.rv-row span:first-child{color:var(--mute)}
.rv-row span:last-child{text-align:right;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
@keyframes rv-pulse{50%{opacity:.25}}
@keyframes rv-ripple{0%{opacity:.5;transform:scale(1)}100%{opacity:0;transform:scale(1.9)}}
@keyframes rv-wave{from{transform:translateX(0)}to{transform:translateX(-120px)}}
@keyframes rv-slide{from{opacity:0;transform:translateY(-12px)}to{opacity:1;transform:none}}
@keyframes rv-shake{0%{opacity:0;transform:none;box-shadow:0 0 0 0 rgba(180,35,24,0)}15%{opacity:1;transform:translateX(-7px)}30%{transform:translateX(7px);box-shadow:0 0 0 6px rgba(180,35,24,.16)}45%{transform:translateX(-4px)}60%{transform:translateX(2px)}100%{opacity:1;transform:none;box-shadow:0 0 0 0 rgba(180,35,24,0)}}
@keyframes rv-pop{0%{opacity:0;transform:scale(.96)}60%{opacity:1;transform:scale(1.02)}100%{opacity:1;transform:none}}
@media (prefers-reduced-motion: reduce){.rv *{animation:none!important;transition:none!important}.rv-ring{opacity:0}}
@media (max-width:720px){.rv-wrap{padding:24px 20px}.rv-title h1{font-size:30px;line-height:36px}.rv-spend,.rv-side{width:100%}}
`;
