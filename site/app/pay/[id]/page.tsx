import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ClientInvoiceCard } from "@/components/client-invoice-card";
import { HandRule } from "@/components/hand";
import { usd0 } from "@/lib/invoices";
import { getState } from "@/lib/store";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Steep Studio · invoice" };

export default async function Page({ params }: PageProps<"/pay/[id]">) {
  const { id } = await params;
  const s = await getState();
  const inv = s.clientInvoices.find((i) => i.id === id);
  if (!inv) notFound();
  const booking = inv.bookingId ? s.bookings.find((b) => b.id === inv.bookingId) : undefined;
  const first = inv.clientName.split(/\s+/)[0] || "there";
  const paid = inv.status === "paid";
  return (
    <div className="py">
      <style>{CSS}</style>
      <main className="py-main">
        <div className="py-brand">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/brand/mark.svg" alt="" width={32} height={32} />
          <span className="py-word">steep studio</span>
          <span className="py-muted">· matcha catering</span>
        </div>
        <p className="py-muted">{inv.company ? `For ${inv.company}` : "Your event"} · {inv.id}{inv.bookingId ? ` · booking ${inv.bookingId}` : ""}</p>
        <h1 className="py-h1">{paid ? "paid, thank you" : "your invoice"}</h1>
        <HandRule width={560} seed={2.3} />
        <p className="py-p">{paid ? `Thanks, ${first}. Your matcha bar is booked and staffed. See you there.` : `Hi ${first}, your matcha bar is booked and staffed. Here's the bill.`}</p>
        <ClientInvoiceCard inv={inv} eventDate={booking?.date} foot="Demo payment, no card needed." />
        {paid ? (
          <div id="invoice-paid" className="py-paid">
            <span className="py-tick">✓</span> paid {inv.paidAt ? new Date(inv.paidAt).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: "America/Los_Angeles" }) : ""}
          </div>
        ) : (
          <form action={`/api/invoices/${inv.id}/pay?redirect=1`} method="post">
            <button type="submit" id="pay-invoice" className="py-btn">pay {usd0(inv.total)}</button>
          </form>
        )}
        <p className="py-foot">Sent by matchaNotté, Steep Studio&apos;s booking assistant.</p>
      </main>
    </div>
  );
}

const CSS = `
.py{min-height:100vh;background:#fff;color:#1A1A1A;font-family:var(--font-outfit),system-ui,sans-serif;font-weight:300;letter-spacing:.03em;font-size:15px;padding:64px}
.py-main{max-width:620px;margin:0 auto}
.py-brand{display:flex;align-items:center;gap:10px;margin-bottom:48px}
.py-word{font-family:var(--font-gaegu),cursive;font-size:30px;letter-spacing:.05em}
.py-muted{color:#5C5C57;font-size:15px}
.py-mono{font-family:var(--font-geist-mono),ui-monospace,monospace;letter-spacing:0}
.py-h1{font-family:var(--font-gaegu),cursive;font-weight:400;font-size:52px;line-height:52px;letter-spacing:.05em;margin:6px 0 8px}
.py-p{margin:20px 0 28px;line-height:23px}
.py-lines{list-style:none;margin:0;padding:0}
.py-lines li{display:grid;grid-template-columns:1fr auto 110px;gap:16px;align-items:baseline;padding:12px 0;border-bottom:1px solid #ECECEC}
.py-lines li .py-mono{text-align:right}
.py-total{border-bottom:none!important;font-family:var(--font-gaegu),cursive;font-size:26px}
.py-total .py-mono{font-size:22px}
.py-btn{margin-top:32px;width:100%;height:54px;border-radius:999px;background:#B9D17E;color:#1A1A1A;border:1.6px solid #1A1A1A;font-family:var(--font-gaegu),cursive;font-size:26px;letter-spacing:.05em;cursor:pointer;transition:transform .2s,background .2s}
.py-btn:hover{background:#AFC873;transform:translateY(-1px)}

.py-paid{margin-top:32px;display:flex;align-items:center;justify-content:center;gap:10px;height:54px;border-radius:999px;border:1.6px solid #1A1A1A;font-family:var(--font-gaegu),cursive;font-size:26px;color:#4F6B1F}
.py-tick{display:inline-flex;width:28px;height:28px;border-radius:50%;background:#B9D17E;border:1.4px solid #1A1A1A;color:#1A1A1A;align-items:center;justify-content:center;font-size:18px}
.py-foot{margin-top:48px;text-align:center;color:#5C5C57;font-size:13px}
@media (max-width:640px){.py{padding:32px 20px}.py-h1{font-size:40px;line-height:42px}}
`;
