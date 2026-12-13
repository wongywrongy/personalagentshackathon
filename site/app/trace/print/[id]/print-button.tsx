"use client";
export function PrintButton() {
  return <button className="btn" id="print-itinerary" onClick={() => window.print()}>Print or save as PDF</button>;
}
