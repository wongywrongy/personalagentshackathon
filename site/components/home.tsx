"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { HandRule, WobFilter } from "@/components/hand";
import { MatchaCup } from "@/components/matcha-cup";
import { RUN_STEPS, type Run, type RunSummary, type StepState } from "@/lib/types";

type Activity = { at: string; source: string; text: string; href?: string };

// Board geometry (Threads board): 8 stations on an S-curve that ends at the cup.
const PATH =
  "M -40 96 L 30 96 C 75.7 96 75.7 196 121.4 196 C 167.1 196 167.1 96 212.9 96 C 258.6 96 258.6 196 304.3 196 C 350 196 350 96 395.7 96 C 441.4 96 441.4 196 487.1 196 C 532.9 196 532.9 96 578.6 96 C 624.3 96 624.3 196 670 196 C 730 196 740 136 792 136";
const XS = [30, 121.4, 212.9, 304.3, 395.7, 487.1, 578.6, 670];
const Y = (i: number) => (i % 2 ? 196 : 96);
const BOARD_W = 940;
const BOARD_H = 300;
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
const who = (r: { clientName?: string; company?: string; subject?: string; threadId: string }) =>
  lower([r.clientName, r.company].filter(Boolean).join(" · ") || r.subject || r.threadId);

function statusWord(s: Pick<Run, "status" | "stoppedReason">) {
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
  const pane = useJson<{ run: Run | null; activity: Activity[] }>(selected ? `/api/run/${encodeURIComponent(selected)}` : null, 1000);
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
          <span className="hm-for">for steep studio</span>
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
              <a
                key={r.threadId}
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
            ))}
            {!list.length ? <p className="hm-empty">No client emails yet. When one arrives it shows up here.</p> : null}
          </nav>
        </aside>

        <main className="hm-pane">
          {run ? <Pane key={run.threadId} run={run} activity={pane?.activity ?? []} /> : <EmptyPane />}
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

function Pane({ run, activity }: { run: Run; activity: Activity[] }) {
  const states = run.steps.map((s) => s.state);
  const done = states.filter((s) => s === "done").length;
  const current = Math.min(8, states.findIndex((s) => s !== "done") + 1 || 8);
  const lanes = ["booking", "supplies", "staffing"];
  const replays = [...lanes.map((l) => ({ lane: l, url: run.replays.find((r) => r.lane === l)?.url })), ...run.replays.filter((r) => !lanes.includes(r.lane))];
  const theirs = (run.email.theirs ?? "").replace(/^(from|to|subject|date):.*$/gim, "").replace(/\s*\n\s*/g, " ").trim();
  const formSentDone = run.steps.find((s) => s.key === "form_sent")?.state === "done";
  const answers = Object.entries(run.email.answers ?? {}).filter(([, v]) => v !== "" && v !== false);

  return (
    <div className="hm-fade">
      <div className="hm-title">
        <h1 className="hm-h1" id="run-title">{who(run)}</h1>
        <span className={`hm-step s-${run.status.replace(/ /g, "-")}`} id="run-status">
          {run.status === "done" ? "done · 8 of 8" : `${statusWord(run)} · step ${current} of 8`}
        </span>
      </div>
      <div className="hm-subject">{run.subject ?? DASH}</div>
      <HandRule width={968} seed={2.7} />

      <div className="hm-bubbles">
        <div className="hm-bub">
          <div className="hm-bub-l">their email</div>
          <div className="hm-bub-b hm-clamp" id="thread-theirs">{theirs ? `“${theirs}”` : DASH}</div>
        </div>
        <div className="hm-bub">
          <div className="hm-bub-l">our reply</div>
          <div className="hm-bub-b" id="thread-reply">
            {run.email.ourReply ? (
              <>
                {run.email.ourReply.replace(/https?:\/\/\S+/g, "").replace(/\s*matchanott[eé],? for steep studio\s*$/i, "").trim()}{" "}
                {run.email.formUrl ? <a href={run.email.formUrl} target="_blank" rel="noreferrer">steep studio form ↗</a> : null}
              </>
            ) : run.email.formUrl ? (
              <>Form ready, reply not sent from an inbox: <a href={run.email.formUrl} target="_blank" rel="noreferrer">steep studio form ↗</a></>
            ) : formSentDone ? (
              "No form needed: the email had everything."
            ) : (
              DASH
            )}
          </div>
        </div>
        <div className="hm-bub">
          <div className="hm-bub-l">form answers</div>
          <div className="hm-bub-b" id="thread-answers">
            {answers.length
              ? answers.map(([k, v], i) => (
                  <span key={k}>
                    {i ? " · " : ""}<span className="hm-muted">{k.replace(/^addon-/, "")}</span> {v === true ? "yes" : String(v)}
                  </span>
                ))
              : DASH}
          </div>
        </div>
      </div>

      <Board threadId={run.threadId} states={states} done={done} />

      <div className="hm-sections">
        <section className="hm-sec" style={{ flex: 1.4 }}>
          <h2 className="hm-h3">activity</h2>
          <HandRule width={420} seed={3.4} />
          <ul className="hm-act" id="run-activity">
            {activity.map((a) => (
              <li key={a.at + a.text} className="hm-in">
                <span className="hm-act-src">{lower(a.source)}</span>
                <span className="hm-act-t">{a.text}</span>
              </li>
            ))}
            {!activity.length ? <li className="hm-muted">{DASH}</li> : null}
          </ul>
        </section>

        <section className="hm-sec" style={{ flex: 1.15 }}>
          <h2 className="hm-h3">spend</h2>
          <HandRule width={360} seed={4.2} />
          <div className="hm-amt">
            <span className="hm-mono" id="run-spent">{run.status === "queued" ? "$––.––" : money(run.spent)}</span>
            <span className="hm-muted">of {money(run.cap)} cap</span>
          </div>
          <div className="hm-meter"><span style={{ width: `${Math.min(100, (run.spent / (run.cap || 50)) * 100)}%` }} /></div>
          <div className="hm-pills" id="run-guard">
            {run.guard.map((g, i) => (
              <div key={i} className={`hm-pill ${g.verdict}`}>
                <div className="hm-pill-top">
                  <span className="hm-pill-name">{g.label || DASH}</span>
                  <span className="hm-mono">{money(g.amount)}</span>
                  <b>{g.verdict === "refused" ? "refused" : "paid"}</b>
                </div>
                <div className="hm-pill-why">{g.reason}</div>
              </div>
            ))}
            {!run.guard.length ? <div className="hm-muted">{DASH}</div> : null}
          </div>
        </section>

        <section className="hm-sec" style={{ flex: .8 }}>
          <h2 className="hm-h3">replays</h2>
          <HandRule width={260} seed={5.6} />
          <Row k="traceroot" v={run.traceUrl ? <a href={run.traceUrl} target="_blank" rel="noreferrer" id="run-trace">open ↗</a> : DASH} />
          {replays.map((r) => (
            <Row key={r.lane} k={`notte · ${r.lane}`} v={r.url ? <a href={r.url} target="_blank" rel="noreferrer">open ↗</a> : DASH} />
          ))}
          <Row k="smol" v={run.smol?.network ?? DASH} />
          <Row k="keys" v={run.smol?.keys ?? DASH} />
          <Row k="model" v={run.model ?? DASH} />
        </section>
      </div>
    </div>
  );
}

function Row({ k, v }: { k: string; v: React.ReactNode }) {
  return (
    <div className="hm-kv">
      <span className="hm-muted">{k}</span>
      <span>{v}</span>
    </div>
  );
}

/** The 8-station path and the cup. On a thread switch the line redraws quickly to that run's step. */
function Board({ threadId, states, done }: { threadId: string; states: StepState[]; done: number }) {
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
    const fit = () => setScale(Math.min(1, el.clientWidth / BOARD_W, Math.max(0.6, (window.innerHeight - 630) / BOARD_H)));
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
  const len = geo?.len ?? 1200;
  const drawn = allDone ? len : reached < 0 || !geo ? 0 : geo.at[reached];
  const shown = phase === "reset" ? 0 : drawn;
  const tr = phase === "reset" ? "none" : phase === "fast" ? ".6s linear" : "1.2s linear";

  return (
    <div className="hm-fit" ref={fitRef} style={{ height: BOARD_H * scale }}>
      <div className="hm-board" style={{ transform: `scale(${scale})` }}>
        <svg width="800" height="300" viewBox="0 0 800 300" aria-hidden="true" className="hm-svg">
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
              <span className={`hm-ring ${st}`} style={{ left: x - 31, top: y - 31 }} />
              <span className={`hm-stn ${st}`} id={`step-${s.key}`} data-state={st} style={{ left: x - 26, top: y - 26 }}>
                <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">{ICONS[i]}</svg>
              </span>
              <div className={`hm-lb ${st}`} style={{ left: x - 70, top: i % 2 ? y + 32 : y - 100 }}>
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
        <MatchaCup progress={done / 8} height={190} className="hm-cup" />
      </div>
    </div>
  );
}

const EASE = "cubic-bezier(.2,.8,.2,1)";
const CSS = `
.hm{--ink:#1A1A1A;--hair:#ECECEC;--soft:#B9D17E;--matcha:#6E8F2F;--red:#B42318;--grey:#8A8A8A;--hand:var(--font-gaegu),cursive;
  position:relative;height:100vh;min-height:760px;overflow:hidden;background:#FFFFFF;color:var(--ink);
  font-family:var(--font-outfit),system-ui,sans-serif;font-weight:300;letter-spacing:.03em;font-size:14px}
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
.hm-row.sel{background:#F6F9EE}
.hm-bar{position:absolute;left:0;top:10px;bottom:10px;width:4px;border-radius:2px;background:var(--soft);border:1px solid var(--ink)}
.hm-row-name{display:block;font-family:var(--hand);font-size:22px;letter-spacing:.03em;line-height:24px}
.hm-row-sub{display:block;font-size:13px;color:var(--grey);margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.hm-row-foot{display:flex;justify-content:space-between;align-items:center;margin-top:8px}
.hm-dots{display:flex;gap:4px}
.hm-d{width:9px;height:9px;border-radius:50%;border:1.3px solid var(--ink);background:#fff}
.hm-d.done{background:var(--soft)}
.hm-d.running{background:#fff;box-shadow:0 0 0 2px rgba(110,143,47,.3)}
.hm-d.failed{border-color:var(--red);box-shadow:0 0 0 1.5px var(--red)}
.hm-st{font-family:var(--hand);font-size:17px;display:flex;align-items:center;color:var(--grey)}
.hm-st.s-running{color:var(--matcha)}.hm-st.s-stopped{color:var(--red)}.hm-st.s-done{color:var(--ink)}
.hm-empty{color:var(--grey);font-size:14px;padding:14px 0}
.hm-pane{min-width:0;min-height:0;overflow:hidden;padding-left:28px}
.hm-fade{animation:hm-fade .2s ease both}
.hm-title{display:flex;align-items:baseline;justify-content:space-between;gap:16px}
.hm-h1{margin:-4px 0 0;font-family:var(--hand);font-weight:400;font-size:40px;line-height:42px;letter-spacing:.05em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.hm-step{font-family:var(--hand);font-size:20px;color:var(--grey);white-space:nowrap}
.hm-step.s-running{color:var(--matcha)}.hm-step.s-stopped{color:var(--red)}.hm-step.s-done{color:var(--ink)}
.hm-subject{font-size:13px;color:var(--grey);margin:2px 0 6px}
.hm-bubbles{display:grid;grid-template-columns:1fr 1fr 1fr;gap:24px;margin-top:14px}
.hm-bub-l{font-family:var(--hand);font-size:18px;color:var(--grey)}
.hm-bub-b{margin-top:4px;padding:10px 14px;border:1.6px solid var(--ink);border-radius:14px;font-size:13px;line-height:19px;min-height:70px;max-height:84px;overflow:hidden}
.hm-clamp{max-height:82px;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical}
.hm-fit{position:relative;width:100%;margin-top:18px}
.hm-board{position:absolute;left:0;top:0;width:${BOARD_W}px;height:${BOARD_H}px;transform-origin:0 0}
.hm-svg{position:absolute;left:0;top:0;overflow:visible;fill:none;stroke-linecap:round}
.hm-dots-path{stroke:#D4D4D4;stroke-width:2;stroke-dasharray:2 7}
.hm-ink{stroke:var(--ink);stroke-width:2.2}
.hm-trav{position:absolute;left:0;top:0;width:16px;height:16px;border-radius:50%;background:var(--matcha);border:3px solid #fff;box-shadow:0 0 0 1.5px var(--matcha);offset-rotate:0deg;z-index:2}
.hm-divider{position:absolute;left:259px;top:-6px;height:300px;border-left:1px dashed var(--grey);opacity:.4}
.hm-stn{position:absolute;width:52px;height:52px;border-radius:50%;border:1.8px solid var(--ink);background:#fff;color:#B5B5B5;display:flex;align-items:center;justify-content:center;z-index:1;filter:url(#wob);transition:background .45s ${EASE},color .45s ${EASE},transform .45s ${EASE}}
.hm-stn svg{fill:none;stroke:currentColor;stroke-width:1.5;stroke-linecap:round;stroke-linejoin:round}
.hm-stn.running{color:var(--ink);transform:scale(1.1)}
.hm-stn.done{background:var(--soft);color:var(--ink)}
.hm-stn.failed{border-color:var(--red);color:var(--red)}
.hm-ring{position:absolute;width:62px;height:62px;border-radius:50%;border:1.5px solid var(--matcha);opacity:0}
.hm-ring.running{animation:hm-ripple 1.6s ${EASE} infinite}
.hm-lb{position:absolute;width:140px;text-align:center}
.hm-lb-name{font-family:var(--hand);font-size:24px;line-height:24px;letter-spacing:.04em;color:#B5B5B5;transition:color .4s}
.hm-lb.running .hm-lb-name,.hm-lb.done .hm-lb-name,.hm-lb.failed .hm-lb-name{color:var(--ink)}
.hm-lb-via{font-size:12px;color:var(--grey);margin-top:4px}
.hm-word{position:relative;height:18px;margin-top:2px;font-family:var(--hand);font-size:16px}
.hm-word span{position:absolute;inset:0;transition:opacity .4s ${EASE}}
.w-waiting{color:#B5B5B5}.w-running{color:var(--matcha)}.w-done{color:var(--ink)}.w-failed{color:var(--red)}
.hm-cup{position:absolute!important;left:780px;top:42px}
.hm-sections{display:flex;gap:36px;margin-top:10px;align-items:flex-start}
.hm-sec{min-width:0;overflow:hidden}
.hm-h3{margin:0 0 4px;font-family:var(--hand);font-weight:400;font-size:26px;letter-spacing:.04em}
.hm-act{list-style:none;margin:6px 0 0;padding:0}
.hm-act li{display:flex;gap:12px;padding:6px 0;border-top:1px solid var(--hair);font-size:13px}
.hm-act-src{width:96px;flex:none;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:var(--grey)}
.hm-act-t{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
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
