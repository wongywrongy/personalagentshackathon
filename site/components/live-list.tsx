"use client";

import { useState } from "react";

/**
 * Keyed rows rendered on the server. Rows present on first paint rise in with a stagger;
 * rows that arrive later (after a refresh) slide in. CSS animations run once per element mount.
 */
export function LiveList({ rows, className, id, itemClassName = "" }: { rows: { key: string; node: React.ReactNode; attrs?: Record<string, string> }[]; className?: string; id?: string; itemClassName?: string }) {
  const [initial] = useState(() => new Set(rows.map((r) => r.key)));
  return (
    <ol id={id} className={className}>
      {rows.map((r, i) => {
        const first = initial.has(r.key);
        return (
          <li key={r.key} className={`${itemClassName} ${first ? "pop" : "slide-in"}`} style={first ? { animationDelay: `${Math.min(i, 12) * 35}ms` } : undefined} {...r.attrs}>
            {r.node}
          </li>
        );
      })}
    </ol>
  );
}
