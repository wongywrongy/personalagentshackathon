"use server";

import { go } from "@/lib/go";
import { requireSignIn } from "@/lib/auth";
import { mutate, nextId } from "@/lib/store";
import { checklistFor } from "@/lib/domain";
import { BOOKING_STATUSES, PACKAGES, type BookingStatus, type PackageId } from "@/lib/types";

const s = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const now = () => new Date().toISOString();

export async function markRead(id: string) {
  await requireSignIn("hojicha");
  await mutate((st) => {
    const m = st.inbox.find((x) => x.id === id);
    if (m) m.read = true;
  });
}

export async function createBooking(formData: FormData) {
  await requireSignIn("hojicha");
  const pkg = s(formData, "package") as PackageId;
  const headcount = Number(s(formData, "headcount"));
  const errors: string[] = [];
  if (!s(formData, "client")) errors.push("client");
  if (!s(formData, "date")) errors.push("date");
  if (!s(formData, "startTime")) errors.push("startTime");
  if (!s(formData, "address")) errors.push("address");
  if (!Number.isFinite(headcount) || headcount < 1) errors.push("headcount");
  if (!PACKAGES.some((p) => p.value === pkg)) errors.push("package");
  const fromMsg = s(formData, "fromMessage");
  if (errors.length) {
    const q = new URLSearchParams({ error: errors.join(",") });
    if (fromMsg) q.set("from", fromMsg);
    go(`/hojicha/bookings/new?${q}`);
  }
  const id = await mutate((st) => {
    const num = 1042 + st.bookings.filter((b) => Number(b.id.slice(3)) >= 1042).length;
    const id = `BK-${num}`;
    const status = (BOOKING_STATUSES.includes(s(formData, "status") as BookingStatus) ? s(formData, "status") : "Confirmed") as BookingStatus;
    st.bookings.push({
      id,
      client: s(formData, "client"),
      contactName: s(formData, "contactName"),
      contactEmail: s(formData, "contactEmail"),
      date: s(formData, "date"),
      startTime: s(formData, "startTime"),
      endTime: s(formData, "endTime"),
      address: s(formData, "address"),
      headcount,
      package: pkg,
      addOns: formData.getAll("addOns").map(String),
      status,
      notes: s(formData, "notes"),
      itinerary: [],
      checklist: checklistFor(pkg, headcount),
      activity: [{ at: now(), text: `Booking created (${status})` }],
      createdAt: now(),
    });
    const m = fromMsg ? st.inbox.find((x) => x.id === fromMsg) : undefined;
    if (m) {
      m.bookingId = id;
      m.read = true;
    }
    return id;
  });
  go(`/hojicha/bookings/${id}?created=1`);
}

export async function updateStatus(id: string, formData: FormData) {
  await requireSignIn("hojicha");
  const status = s(formData, "status") as BookingStatus;
  if (!BOOKING_STATUSES.includes(status)) go(`/hojicha/bookings/${id}`);
  await mutate((st) => {
    const b = st.bookings.find((x) => x.id === id);
    if (!b || b.status === status) return;
    b.activity.unshift({ at: now(), text: `Status changed from ${b.status} to ${status}` });
    b.status = status;
  });
  go(`/hojicha/bookings/${id}?saved=status`);
}

export async function addItineraryRow(id: string, formData: FormData) {
  await requireSignIn("hojicha");
  const time = s(formData, "time");
  const activity = s(formData, "activity");
  if (!time || !activity) go(`/hojicha/bookings/${id}?tab=itinerary&error=row`);
  await mutate((st) => {
    const b = st.bookings.find((x) => x.id === id);
    if (!b) return;
    b.itinerary.push({ id: nextId(st, "it_"), time, activity, durationMin: Number(s(formData, "durationMin")) || 0, notes: s(formData, "notes") });
    b.itinerary.sort((a, c) => a.time.localeCompare(c.time));
    b.activity.unshift({ at: now(), text: `Itinerary: added ${time} ${activity}` });
  });
  go(`/hojicha/bookings/${id}?tab=itinerary`);
}

export async function removeItineraryRow(id: string, rowId: string) {
  await requireSignIn("hojicha");
  await mutate((st) => {
    const b = st.bookings.find((x) => x.id === id);
    if (!b) return;
    const row = b.itinerary.find((r) => r.id === rowId);
    b.itinerary = b.itinerary.filter((r) => r.id !== rowId);
    if (row) b.activity.unshift({ at: now(), text: `Itinerary: removed ${row.time} ${row.activity}` });
  });
  go(`/hojicha/bookings/${id}?tab=itinerary`);
}

export async function saveChecklist(id: string, formData: FormData) {
  await requireSignIn("hojicha");
  const done = new Set(formData.getAll("done").map(String));
  const extra = s(formData, "newItem");
  await mutate((st) => {
    const b = st.bookings.find((x) => x.id === id);
    if (!b) return;
    for (const item of b.checklist) item.done = done.has(item.id);
    if (extra) b.checklist.push({ id: nextId(st, "ck_"), label: extra, done: false });
    b.activity.unshift({ at: now(), text: `Checklist saved (${b.checklist.filter((c) => c.done).length}/${b.checklist.length} packed)` });
  });
  go(`/hojicha/bookings/${id}?tab=checklist&saved=checklist`);
}

export async function saveNotes(id: string, formData: FormData) {
  await requireSignIn("hojicha");
  await mutate((st) => {
    const b = st.bookings.find((x) => x.id === id);
    if (!b) return;
    b.notes = s(formData, "notes");
    b.activity.unshift({ at: now(), text: "Notes updated" });
  });
  go(`/hojicha/bookings/${id}?saved=notes`);
}
