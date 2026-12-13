import { activityFeed } from "@/lib/activity";
import { needed, shortfall } from "@/lib/domain";
import { foldRuns } from "@/lib/run";
import { getState, runEvents } from "@/lib/store";

export const dynamic = "force-dynamic";

/** GET /api/run/<threadId>  one thread's run, what happened in the apps since it started,
 *  and the records its station modals show (booking, staffing chat, client invoice). */
export async function GET(_req: Request, ctx: RouteContext<"/api/run/[threadId]">) {
  const { threadId } = await ctx.params;
  const [events, s] = await Promise.all([runEvents(), getState()]);
  const run = foldRuns(events)[threadId] ?? null;
  if (!run) return Response.json({ run: null, activity: [] }, { status: 404 });

  const since = run.startedAt;
  // a finished run only shows what happened while it ran, not later threads' events
  const ended = run.status === "done" || run.status === "stopped" ? new Date(Date.parse(run.updatedAt) + 5000).toISOString() : null;
  // each row its own text: drop the "BK-1042 Northwind Labs:" prefix booking events carry
  const activity = activityFeed(s, 80)
    .filter((a) => a.at >= since && (!ended || a.at <= ended))
    .slice(0, 8)
    .map((a) => ({ ...a, text: a.text.replace(/^BK-\d+ [^:]+: /, "") }));

  const booking = (run.bookingId && s.bookings.find((b) => b.id === run.bookingId)) || null;
  const team = new Map(s.smol.team.map((t) => [t.id, t]));
  const shifts = booking ? s.smol.shifts.filter((x) => x.bookingRef === booking.id) : [];
  const filled = shifts.find((x) => x.status === "Filled" && x.assignee);
  const dms = new Set(s.smol.channels.filter((c) => c.kind === "dm").map((c) => c.id));
  const chat = s.smol.messages
    .filter((m) => m.at >= since && (!ended || m.at <= ended) && dms.has(m.channelId))
    .slice(-8)
    .map((m) => ({ at: m.at, who: m.author === "manager" ? "Steep Studio" : team.get(m.author)?.name ?? m.author, text: m.text }));
  const invoice = run.invoice ? s.clientInvoices.find((i) => i.id === run.invoice!.id) ?? null : null;
  const payments = s.payments.filter((p) => p.paidAt >= since && (!ended || p.paidAt <= ended));
  const req = run.requestId ? s.requests.find((r) => r.id === run.requestId) : undefined;
  const details = (req?.context?.details ?? {}) as { missing?: unknown };
  const request = req
    ? { id: req.id, fields: req.fields, known: req.known, answers: req.answers, createdAt: req.createdAt, submittedAt: req.submittedAt,
        missing: Array.isArray(details.missing) ? details.missing.map(String) : [] }
    : null;
  // what this job needs vs what's on the shelf (same numbers Trace HQ's inventory page shows the agent)
  const stock = booking
    ? s.inventory.map((i) => ({ item: i.item, unit: i.unit, onHand: i.onHand, needed: needed(i, booking.headcount), short: shortfall(i, booking.headcount) }))
    : [];

  return Response.json({
    run,
    activity,
    booking,
    staffing: { shifts, accepted: filled ? team.get(filled.assignee!)?.name ?? filled.assignee : null, chat },
    invoice,
    payments,
    request,
    stock,
  });
}
