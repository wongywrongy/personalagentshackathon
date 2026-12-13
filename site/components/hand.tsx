/** Hand-drawn bits shared by the run view and the client form. */

/** A wobbly horizontal rule: y = 1.6 sin(x/53 + seed) + 1.1 sin(x/131 + 2 seed). */
export function HandRule({ width, seed = 1, className }: { width: number; seed?: number; className?: string }) {
  let d = "";
  for (let x = 0; x <= width; x += 8) {
    const y = 1.6 * Math.sin(x / 53 + seed) + 1.1 * Math.sin(x / 131 + 2 * seed);
    d += `${x ? "L" : "M"}${x} ${y.toFixed(2)} `;
  }
  return (
    <svg width={width} height="10" viewBox={`0 -5 ${width} 10`} aria-hidden="true" className={className} style={{ display: "block", overflow: "visible", maxWidth: "100%" }}>
      <path d={d} fill="none" stroke="#1A1A1A" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** The "wob" displacement filter. Render once per page; use filter:url(#wob) on outlines only. */
export function WobFilter() {
  return (
    <svg width="0" height="0" style={{ position: "absolute" }} aria-hidden="true">
      <filter id="wob">
        <feTurbulence type="fractalNoise" baseFrequency=".012" numOctaves="1" seed="4" />
        <feDisplacementMap in="SourceGraphic" scale="3" />
      </filter>
    </svg>
  );
}
