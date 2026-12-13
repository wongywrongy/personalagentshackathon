import { needed, shortfall, crewOf, needOf } from "@/lib/domain";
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
  // the activity log: the run's own decisions, money events and outcomes, newest first (no clicks or logins)
  const activity = [...(run.log ?? [])].reverse().map((r) => ({ at: r.at, source: r.kind, text: r.text, tone: r.tone }));

  const booking = (run.bookingId && s.bookings.find((b) => b.id === run.bookingId)) || null;
  const team = new Map(s.smol.team.map((t) => [t.id, t]));
  const shifts = booking ? s.smol.shifts.filter((x) => x.bookingRef === booking.id) : [];
  // everyone who accepted this booking's shift, with their hours and pay
  const crew = shifts.flatMap((x) => crewOf(x).map((id) => ({ name: team.get(id)?.name ?? id, start: x.start, end: x.end, pay: x.pay, role: x.role })));
  const crewNeeded = shifts.length ? needOf(shifts[0]) : 2;
  const dms = new Set(s.smol.channels.filter((c) => c.kind === "dm").map((c) => c.id));
  const chat = s.smol.messages
    .filter((m) => m.at >= since && (!ended || m.at <= ended) && dms.has(m.channelId))
    .slice(-8)
    .map((m) => ({ at: m.at, who: m.author === "manager" ? "MatchaNotté" : team.get(m.author)?.name ?? m.author, text: m.text }));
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

  // the supplier bills this run paid, refused or skipped, as stored by Primitive Wholesale (for the receipt / refused / skipped cards)
  const numbers = new Set([...run.guard.map((g) => g.invoice), ...(run.skipped ?? []).map((x) => x.invoice)].filter(Boolean) as string[]);
  const bills = s.primitive.invoices.filter((i) => numbers.has(i.number)).map((i) => {
    const order = i.orderId ? s.primitive.orders.find((o) => o.id === i.orderId) : undefined;
    const pay = s.payments.find((p) => p.invoiceNumber === i.number);
    return { number: i.number, payee: i.payee, remitTo: i.remitTo, description: i.description, amount: i.amount, issued: i.issued, due: i.due,
      status: i.status, lines: order?.lines ?? null, orderPo: order?.poNumber ?? null, receipt: pay?.receipt ?? null, paidAt: pay?.paidAt ?? null, method: pay?.method ?? null };
  });

  return Response.json({
    run,
    activity,
    booking,
    staffing: { shifts, accepted: crew.length ? crew.map((c) => c.name).join(" and ") : null, crew, needed: crewNeeded, chat },
    invoice,
    payments,
    request,
    stock,
    bills,
    rules: { spendCap: s.rules.spendCap, approvedPayees: s.rules.approvedPayees },
  });
}
