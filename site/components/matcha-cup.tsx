"use client";

import { useEffect, useRef } from "react";

/**
 * A hand-drawn cup that fills with matcha. Two aligned stills (empty, full) in one box;
 * the full one is revealed from the bottom by a window whose top edge is a scrolling sine wave.
 */
const A = 5; // wave amplitude, px
const TOP = 0.0954; // liquid surface when full, as a share of the height (just above the foam, inside the rim)
const BOT = 0.948; // inside bottom of the cup

/** Window top (px) for a progress: the wave sits fully below the bottom at 0 and fully above the foam at 1. */
const levelTop = (p: number, H: number) => BOT * H + A + Math.min(1, Math.max(0, p)) * (TOP * H - A - (BOT * H + A)) - A;

const WAVE = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='60' height='${2 * A}'%3E%3Cpath d='M0 ${A} Q15 0 30 ${A} T60 ${A} V${2 * A} H0Z'/%3E%3C/svg%3E")`;
const EASE = "cubic-bezier(.2,.8,.2,1)";

export function MatchaCup({ progress, height: H = 240, className, style }: { progress: number; height?: number; className?: string; style?: React.CSSProperties }) {
  const W = Math.round((H * 390) / 520); // the stills are 390 x 520
  const win = useRef<HTMLDivElement>(null);
  const slosh = useRef<HTMLDivElement>(null);
  const last = useRef<number | null>(null);

  useEffect(() => {
    const el = win.current;
    if (!el) return;
    const to = levelTop(progress, H);
    const from = last.current;
    last.current = to;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (from === null || still || Math.abs(from - to) < 0.5) {
      el.style.top = `${to}px`;
      return;
    }
    // A pour: ease to the new level, overshoot a little, settle.
    const over = to + (to - from) * 0.08;
    el.animate([{ top: `${from}px` }, { top: `${over}px`, offset: 0.72, easing: EASE }, { top: `${to}px` }], { duration: 900, easing: EASE, fill: "forwards" })
      .finished.then(() => (el.style.top = `${to}px`))
      .catch(() => {});
    slosh.current?.animate(
      [{ transform: "rotate(0deg)" }, { transform: "rotate(-3deg)" }, { transform: "rotate(2deg)" }, { transform: "rotate(0deg)" }],
      { duration: 500, easing: EASE },
    );
  }, [progress, H]);

  return (
    <div className={`mc ${progress >= 1 ? "mc-full" : ""} ${className ?? ""}`} style={{ width: W, height: H, ...style }} role="img" aria-label={`Cup ${Math.round(progress * 100)}% full`}>
      <style>{css(W, H)}</style>
      <div className="mc-float">
        <div className="mc-jitter">
          <div className="mc-slosh" ref={slosh}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/brand/cup-empty.png" alt="" className="mc-img" />
            <div className="mc-win" ref={win} style={{ top: levelTop(0, H) }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/brand/cup-full.png" alt="" className="mc-img mc-full-img" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

const css = (W: number, H: number) => `
.mc{position:relative;flex:none}
.mc-float,.mc-jitter,.mc-slosh{position:absolute;inset:0;transform-origin:50% 92%}
.mc-img{position:absolute;left:0;top:0;width:${W}px;height:${H}px;display:block;user-select:none;pointer-events:none;filter:url(#wob)}
.mc-win{position:absolute;left:0;right:0;bottom:0;overflow:hidden;
  -webkit-mask-image:${WAVE},linear-gradient(#000,#000);mask-image:${WAVE},linear-gradient(#000,#000);
  -webkit-mask-repeat:repeat-x,no-repeat;mask-repeat:repeat-x,no-repeat;
  -webkit-mask-size:60px ${2 * A}px,100% 100%;mask-size:60px ${2 * A}px,100% 100%;
  -webkit-mask-position:0 0,0 ${2 * A}px;mask-position:0 0,0 ${2 * A}px;
  animation:mc-wave 2.4s linear infinite}
.mc-full-img{top:auto;bottom:0}
.mc-jitter{animation:mc-jitter .6s steps(2,jump-none) infinite alternate}
.mc-full .mc-float{animation:mc-float 2.5s ease-in-out infinite alternate}
@keyframes mc-wave{from{-webkit-mask-position:0 0,0 ${2 * A}px;mask-position:0 0,0 ${2 * A}px}to{-webkit-mask-position:60px 0,0 ${2 * A}px;mask-position:60px 0,0 ${2 * A}px}}
@keyframes mc-jitter{from{transform:rotate(-.4deg)}to{transform:rotate(.4deg)}}
@keyframes mc-float{from{transform:translateY(0)}to{transform:translateY(-6px)}}
@media (prefers-reduced-motion: reduce){.mc-win,.mc-jitter,.mc-float{animation:none!important}}
`;
