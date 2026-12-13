import Link from "next/link";
import { PageHeader } from "@/components/common";
import { AutoRefresh } from "@/components/ui";
import { activityFeed, type Source } from "@/lib/activity";
import { fmtDateTime, money, round2 } from "@/lib/domain";
import { getState } from "@/lib/store";

export const metadata = { title: "Activity" };

const DOT: Record<Source, string> = { "Trace HQ": "#0a0a0a", "Primitive Wholesale": "#d9480f", "Smol Teams": "#6d3fc0" };

export default async function Page() {
  const s = await getState();
  const feed = activityFeed(s);
  const runPayments = s.payments.filter((p) => !p.id.startsWith("pay_seed"));
  const spent = round2(runPayments.reduce((t, p) => t + p.amount, 0));
  const pct = Math.min(100, (spent / s.rules.spendCap) * 100);
  return (
    <>
      <AutoRefresh ms={3000} />
      <PageHeader title="Activity" sub="Live across Trace HQ, Primitive Wholesale and Smol Teams. Updates every few seconds." />
      <div className="grid grid-cols-[1fr_300px] gap-6">
        <div className="card">
          <ol className="divide-y divide-line" id="activity-feed">
            {feed.map((e, i) => (
              <li key={i} className="grid grid-cols-[110px_1fr] gap-4 px-5 py-3 text-sm" data-source={e.source} data-kind={e.kind}>
                <span className="text-[13px] tabular-nums text-muted">{fmtDateTime(e.at)}</span>
                <div className="min-w-0">
                  <div className="mb-0.5 flex items-center gap-1.5 text-[12px] text-muted">
                    <span className="size-1.5 rounded-full" style={{ background: DOT[e.source] }} />
                    {e.source}
                  </div>
                  {e.href ? <Link href={e.href} className="hover:underline">{e.text}</Link> : <span>{e.text}</span>}
                </div>
              </li>
            ))}
          </ol>
        </div>
        <aside className="flex h-fit flex-col gap-4">
          <div className="card p-5" id="spend-meter">
            <div className="text-[13px] text-muted">Spent this run</div>
            <div className="mt-1 text-2xl font-semibold tabular-nums">
              {money(spent)} <span className="text-sm font-normal text-muted">of {money(s.rules.spendCap)}</span>
            </div>
            <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-line" role="meter" aria-valuemin={0} aria-valuemax={s.rules.spendCap} aria-valuenow={spent} aria-label="Spend against cap">
              <div className="h-full rounded-full" style={{ width: `${pct}%`, background: pct >= 100 ? "#b42318" : "var(--accent)" }} />
            </div>
            <div className="mt-3 text-[13px] text-muted">{runPayments.length} payment{runPayments.length === 1 ? "" : "s"} · approved payee {s.rules.approvedPayees.join(", ")}</div>
          </div>
          <div className="card p-5 text-sm">
            <div className="text-[13px] text-muted">Scenario</div>
            <div className="mt-1 font-mono">{s.scenario}</div>
          </div>
        </aside>
      </div>
    </>
  );
}
