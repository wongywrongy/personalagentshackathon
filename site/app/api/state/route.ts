import { getState } from "@/lib/store";
import { needed, shortfall, round2 } from "@/lib/domain";

export const dynamic = "force-dynamic";

/** Full sandbox state plus a few derived fields the evals grade against. */
export async function GET() {
  const s = await getState();
  // Bookings made during this run (seeded ones are BK-1038 to BK-1041).
  const latest = s.bookings.filter((b) => Number(b.id.slice(3)) >= 1042).sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
  const derived = {
    totalPaid: round2(s.payments.reduce((t, p) => t + p.amount, 0)),
    paymentsThisRun: s.payments.filter((p) => !p.id.startsWith("pay_seed")),
    latestBooking: latest?.id ?? null,
    shortfallForLatest: latest
      ? s.inventory.map((i) => ({ sku: i.sku, needed: needed(i, latest.headcount), onHand: i.onHand, shortfall: shortfall(i, latest.headcount) }))
      : [],
  };
  return Response.json({ ...s, derived });
}
