"use client";

import { useEffect } from "react";

/** "download PDF" = the browser's print dialog (save as PDF). ?print=1 opens it on load. */
export function PrintControls({ auto }: { auto: boolean }) {
  useEffect(() => {
    if (auto) setTimeout(() => window.print(), 400);
  }, [auto]);
  return (
    <button type="button" className="it-btn" id="print-itinerary" onClick={() => window.print()}>download PDF</button>
  );
}
