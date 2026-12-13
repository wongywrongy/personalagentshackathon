"use client";

import { useEffect, useRef, useState } from "react";

/** Counts from the previous value (0 on first paint) up to `value`. */
export function CountUp({ value, format = "number", duration = 900, id, className }: { value: number; format?: "number" | "money"; duration?: number; id?: string; className?: string }) {
  const [shown, setShown] = useState(0);
  const from = useRef(0);
  useEffect(() => {
    const start = performance.now();
    const a = from.current;
    let raf = 0;
    const tick = (t: number) => {
      const p = Math.min(1, (t - start) / duration);
      const e = 1 - Math.pow(1 - p, 3);
      setShown(a + (value - a) * e);
      if (p < 1) raf = requestAnimationFrame(tick);
      else from.current = value;
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, duration]);
  const text = format === "money" ? shown.toLocaleString("en-US", { style: "currency", currency: "USD" }) : Math.round(shown).toLocaleString("en-US");
  // The final value is in data-value so automation never reads a mid-animation number.
  return (
    <span id={id} className={`tabular-nums ${className ?? ""}`} data-value={value}>
      {text}
    </span>
  );
}

/** A horizontal meter that eases to its width. */
export function Meter({ pct, color, label }: { pct: number; color: string; label: string }) {
  const [w, setW] = useState(0);
  useEffect(() => {
    const t = requestAnimationFrame(() => setW(pct));
    return () => cancelAnimationFrame(t);
  }, [pct]);
  return (
    <div className="h-2 overflow-hidden rounded-full bg-black/[0.06]" role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(pct)}>
      <div className="h-full rounded-full" style={{ width: `${w}%`, background: color, transition: "width 1s cubic-bezier(0.2,0.7,0.2,1), background-color 0.3s" }} />
    </div>
  );
}
