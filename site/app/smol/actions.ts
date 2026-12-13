"use server";

import { go } from "@/lib/go";
import { requireSignIn } from "@/lib/auth";
import { fmtDate, fmtTime } from "@/lib/domain";
import { mutate, nextId } from "@/lib/store";

const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const REPLY_DELAY_MS = Number(process.env.SMOL_REPLY_DELAY_MS ?? 4000);

export async function postShift(formData: FormData) {
  await requireSignIn("smol");
  const date = str(formData, "date");
  const start = str(formData, "start");
  const end = str(formData, "end");
  const role = str(formData, "role");
  const pay = Number(str(formData, "pay"));
  if (!date || !start || !end || !role || !Number.isFinite(pay)) go("/smol/shifts?error=1");
  const assignee = str(formData, "assignee");
  const id = await mutate((s) => {
    const id = nextId(s, "sh_");
    const who = s.smol.team.find((t) => t.id === assignee);
    s.smol.shifts.push({
      id,
      date,
      start,
      end,
      role,
      location: str(formData, "location"),
      pay,
      bookingRef: str(formData, "bookingRef").toUpperCase(),
      assignee: who?.id,
      needed: Number(str(formData, "needed")) || 2,
      assignees: [],
      status: who ? "Offered" : "Open",
      postedAt: new Date().toISOString(),
    });
    s.smol.messages.push({
      id: nextId(s, "m"),
      channelId: "c_events",
      author: "manager",
      text: `New shift: ${role}, ${fmtDate(date)} ${fmtTime(start)} to ${fmtTime(end)}${str(formData, "location") ? ` at ${str(formData, "location")}` : ""}${who ? `. Offered to ${who.name}.` : "."}`,
      at: new Date().toISOString(),
    });
    return id;
  });
  go(`/smol/shifts?posted=${id}&week=${date}`);
}

export async function sendMessage(channelId: string, formData: FormData) {
  await requireSignIn("smol");
  const text = str(formData, "message");
  if (!text) go(`/smol/messages/${channelId}`);
  await mutate((s) => {
    const at = new Date();
    s.smol.messages.push({ id: nextId(s, "m"), channelId, author: "manager", text, at: at.toISOString() });
    const ch = s.smol.channels.find((c) => c.id === channelId);
    const b = ch?.kind === "dm" ? s.smol.team.find((t) => t.id === ch.memberId) : undefined;
    if (!b) return;
    // One scripted reply per burst of messages.
    if (s.smol.pending.some((p) => p.channelId === channelId)) return;
    const shift =
      s.smol.shifts.find((x) => x.assignee === b.id && x.status === "Offered") ??
      [...s.smol.shifts].reverse().find((x) => x.status === "Open" && !(x.assignees ?? []).includes(b.id));
    const dueAt = new Date(at.getTime() + REPLY_DELAY_MS).toISOString();
    if (!shift) {
      s.smol.pending.push({ channelId, baristaId: b.id, dueAt, text: "Hey! Happy to help. Which shift is this for?" });
      return;
    }
    const day = new Date(`${shift.date}T12:00:00Z`).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" });
    const when = `${day}, ${fmtTime(shift.start)} to ${fmtTime(shift.end)}`;
    const unavailable = b.unavailable.includes(shift.date);
    if (unavailable || b.reply === "decline") {
      s.smol.pending.push({
        channelId,
        baristaId: b.id,
        dueAt,
        text: unavailable ? `Sorry, I'm not available on ${day}.` : `Thanks for thinking of me, but I can't take ${when}. I've got a family thing that day.`,
        releaseShiftId: shift.id,
      });
    } else {
      s.smol.pending.push({ channelId, baristaId: b.id, dueAt, text: `Yes, I can take ${when}. Confirmed. Send over the checklist and I'll be there.`, fillShiftId: shift.id });
    }
  });
  go(`/smol/messages/${channelId}`);
}
