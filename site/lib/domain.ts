import type { Booking, ChecklistItem, InventoryItem, PackageId } from "./types";

export function checklistFor(pkg: PackageId, headcount: number): ChecklistItem[] {
  const whisks = Math.max(2, Math.ceil(headcount / 40));
  const items = [
    `Bamboo whisks (${whisks}) and holders`,
    "Matcha tins, sifter and scoops",
    "Oat and whole milk in cooler",
    "Cups, lids and sleeves",
    "Ice (2 bags per 50 guests)",
    "Water jugs, 5 gal (2)",
    "Folding table and linen",
    "Menu sign and card reader",
  ];
  if (pkg === "ceremonial") items.splice(1, 0, "Chawan bowls and tea towels");
  if (pkg === "iced-bar") items.splice(3, 0, "Shakers and pitchers");
  return items.map((label, i) => ({ id: `ck_${i + 1}`, label, done: false }));
}

/** Units needed for an event, rounded up to whole units. */
export function needed(item: InventoryItem, headcount: number) {
  return Math.ceil(item.perGuest * headcount - 1e-9);
}
export function shortfall(item: InventoryItem, headcount: number) {
  return Math.max(0, needed(item, headcount) - item.onHand);
}

import type { Shift } from "./types";
/** Baristas a shift needs (default 2) and the ones who accepted. */
export const needOf = (x: Shift) => x.needed ?? 2;
export const crewOf = (x: Shift) => x.assignees ?? (x.status === "Filled" && x.assignee ? [x.assignee] : []);
export const fillLabel = (x: Shift) => `${Math.min(crewOf(x).length, needOf(x))} of ${needOf(x)} filled`;

/** Deterministic fake drive time from the kitchen. */
export function driveMinutes(address: string) {
  if (!address.trim()) return null;
  let h = 0;
  for (const ch of address.toLowerCase()) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const local = /san francisco|\bsf\b/i.test(address);
  return local ? 12 + (h % 18) : 28 + (h % 35);
}
export const STUDIO_ADDRESS = "2101 Mission St, San Francisco, CA 94110";

export function money(n: number) {
  return n.toLocaleString("en-US", { style: "currency", currency: "USD" });
}

const TZ = "America/Los_Angeles";
export function fmtDate(d: string) {
  if (!d) return "";
  const dt = new Date(`${d}T12:00:00Z`);
  return dt.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
}
export function fmtDateTime(iso: string) {
  return new Date(iso).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: TZ });
}
export function fmtTime(hhmm: string) {
  if (!hhmm) return "";
  const [h, m] = hhmm.split(":").map(Number);
  const ap = h >= 12 ? "pm" : "am";
  const hr = h % 12 === 0 ? 12 : h % 12;
  return `${hr}:${String(m).padStart(2, "0")} ${ap}`;
}

export function packageLabel(p: PackageId) {
  return { classic: "Classic matcha bar", ceremonial: "Ceremonial whisking", "iced-bar": "Iced bar" }[p];
}

export function bookingTotal(b: Booking) {
  const per = { classic: 9, ceremonial: 14, "iced-bar": 11 }[b.package];
  return per * b.headcount + (b.addOns.includes("cup-stamps") ? 120 : 0) + (b.addOns.includes("second-barista") ? 180 : 0);
}

export function round2(n: number) {
  return Math.round(n * 100) / 100;
}
