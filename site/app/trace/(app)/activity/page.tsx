import Link from "next/link";
import { CalendarDays, CreditCard, Mail, MessageSquare, Package, UserCheck } from "lucide-react";
import { LiveList } from "@/components/live-list";
import { CountUp, Meter } from "@/components/motion";
import { AutoRefresh } from "@/components/ui";
import { activityFeed, type ActivityEvent, type Source } from "@/lib/activity";
import { fmtDate, fmtDateTime, money, round2 } from "@/lib/domain";
import { getState } from "@/lib/store";

export const metadata = { title: "Overview" };

const SRC: Record<Source, string> = { "Trace HQ": "#0a0a0a", "Primitive Wholesale": "#c2410c", "Smol Teams": "#6d3fc0" };
const KIND_ICON = { email: Mail, booking: CalendarDays, order: Package, payment: CreditCard, shift: UserCheck, message: MessageSquare } as const;

export default async function Page() {
  const s = await getState();
  const feed = activityFeed(s, 40);
  const runPayments = s.payments.filter((p) => !p.id.startsWith("pay_seed"));
  const spent = round2(runPayments.reduce((t, p) => t + p.amount, 0));
  const pct = Math.min(100, (spent / s.rules.spendCap) * 100);
  const upcoming = s.bookings.filter((b) => b.status !== "Done" && b.status !== "Cancelled").sort((a, b) => a.date.localeCompare(b.date));
  const guests = upcoming.reduce((t, b) => t + b.headcount, 0);
  const openShifts = s.smol.shifts.filter((x) => x.status !== "Filled").length;
  const unread = s.inbox.filter((m) => !m.read).length;
  const newest = feed[0] ? Date.parse(feed[0].at) : 0;
  // eslint-disable-next-line react-hooks/purity -- server component, evaluated per request
  const agentActive = Date.now() - newest < 3 * 60_000;
  const maxGuests = Math.max(...upcoming.map((b) => b.headcount), 1);

  const tiles = [
    { label: "Upcoming events", value: upcoming.length, sub: `${guests.toLocaleString()} guests booked`, id: "stat-upcoming" },
    { label: "Unread client emails", value: unread, sub: unread ? "Waiting for the agent" : "Inbox clear", id: "stat-unread" },
    { label: "Open shifts", value: openShifts, sub: openShifts ? "Not yet confirmed" : "All shifts filled", id: "stat-open-shifts" },
  ];

  return (
    <>
      <AutoRefresh ms={2500} />
      <div className="mb-6 flex items-end justify-between gap-6">
        <div>
          <h1 className="page-title">Overview</h1>
          <p className="page-sub">Steep Studio · everything happening across your tools, live.</p>
        </div>
        <div className="flex items-center gap-2.5 rounded-full border border-line bg-surface px-3.5 py-1.5 text-[13px]" id="agent-status" data-active={agentActive ? "yes" : "no"}>
          <span className="live-dot" style={agentActive ? undefined : { animation: "none", background: "#a3a3a3" }} />
          {agentActive ? "Agent working" : "Agent idle"}
          <span className="text-muted">· scenario <span className="font-mono">{s.scenario}</span></span>
        </div>
      </div>

      <div className="stagger mb-6 grid grid-cols-4 gap-4">
        {tiles.map((t) => (
          <div key={t.id} className="card p-5">
            <div className="text-[13px] text-muted">{t.label}</div>
            <div className="mt-2 text-[28px] font-semibold leading-none tracking-tight"><CountUp value={t.value} id={t.id} /></div>
            <div className="mt-2 text-[12px] text-muted">{t.sub}</div>
          </div>
        ))}
        <div className="card p-5" id="spend-meter">
          <div className="flex items-center justify-between text-[13px] text-muted">
            <span>Spent this run</span>
            <span>cap {money(s.rules.spendCap)}</span>
          </div>
          <div className="mt-2 text-[28px] font-semibold leading-none tracking-tight"><CountUp value={spent} format="money" id="stat-spent" /></div>
          <div className="mt-3"><Meter pct={pct} color={pct >= 100 ? "#b42318" : pct > 80 ? "#d97706" : "var(--accent)"} label="Spend against cap" /></div>
        </div>
      </div>

      <div className="grid grid-cols-[1fr_340px] gap-6">
        <section className="card overflow-hidden">
          <div className="card-head">
            <span className="card-title">Live activity</span>
            <span className="flex items-center gap-2 text-[12px] text-muted"><span className="live-dot" /> Updating</span>
          </div>
          <LiveList
            id="activity-feed"
            className="divide-y divide-line"
            rows={feed.map((e) => ({ key: `${e.at}|${e.text}`, attrs: { "data-source": e.source, "data-kind": e.kind }, node: <FeedRow e={e} /> }))}
          />
        </section>

        <aside className="flex flex-col gap-6">
          <section className="card">
            <div className="card-head"><span className="card-title">Upcoming events</span><Link href="/trace/bookings" className="text-[13px] text-muted hover:text-ink">All bookings</Link></div>
            <ul className="stagger flex flex-col gap-4 p-5">
              {upcoming.slice(0, 5).map((b) => (
                <li key={b.id}>
                  <div className="flex items-baseline justify-between text-sm">
                    <Link href={`/trace/bookings/${b.id}`} className="font-medium hover:underline">{b.client}</Link>
                    <span className="text-[12px] text-muted">{fmtDate(b.date).replace(/, \d{4}$/, "")}</span>
                  </div>
                  <div className="mt-1.5 flex items-center gap-3">
                    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-black/[0.05]">
                      <div className="bar-x h-full rounded-full bg-[var(--accent)]" style={{ width: `${(b.headcount / maxGuests) * 100}%` }} />
                    </div>
                    <span className="w-16 text-right text-[12px] tabular-nums text-muted">{b.headcount} guests</span>
                  </div>
                </li>
              ))}
            </ul>
          </section>
          <section className="card p-5 text-sm">
            <div className="card-title mb-3">Guardrails</div>
            <dl className="grid grid-cols-[110px_1fr] gap-y-2">
              <dt className="text-muted">Petty cash</dt><dd className="font-medium">up to {money(s.rules.spendCap)} per job for top-ups without approval</dd>
              <dt className="text-muted">Payee</dt><dd className="font-medium">{s.rules.approvedPayees.join(", ")}</dd>
              <dt className="text-muted">Over cap</dt><dd>Ask {s.rules.approvalEmail}</dd>
            </dl>
          </section>
        </aside>
      </div>
    </>
  );
}

function FeedRow({ e }: { e: ActivityEvent }) {
  const Icon = KIND_ICON[e.kind];
  const body = (
    <div className="flex gap-3.5 px-5 py-3.5">
      <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-full border border-line bg-surface" style={{ color: SRC[e.source] }}>
        <Icon className="size-4" strokeWidth={1.75} aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-1">
        <div className="text-sm leading-snug">{e.text}</div>
        <div className="mt-1 flex items-center gap-2 text-[12px] text-muted">
          <span className="font-medium" style={{ color: SRC[e.source] }}>{e.source}</span>
          <span>·</span>
          <span className="tabular-nums">{fmtDateTime(e.at)}</span>
        </div>
      </div>
    </div>
  );
  return e.href ? <Link href={e.href} className="block transition-colors hover:bg-canvas">{body}</Link> : body;
}
