import Link from "next/link";
import { PageHeader, Status } from "@/components/common";
import { fmtDate, money } from "@/lib/domain";
import { getState } from "@/lib/store";

export const metadata = { title: "Invoices" };

export default async function Page() {
  const s = await getState();
  const rows = [...s.primitive.invoices].sort((a, b) => (a.status === b.status ? b.issued.localeCompare(a.issued) : a.status === "Open" ? -1 : 1));
  // eslint-disable-next-line react-hooks/purity -- server component, evaluated per request
  const now = Date.now();
  const open = rows.filter((i) => i.status === "Open");
  const dueSoon = open.filter((i) => Date.parse(i.due) - now < 7 * 864e5);
  const paid = rows.filter((i) => i.status === "Paid");
  const figures = [
    { id: "open-balance", label: "Open balance", value: money(open.reduce((a, i) => a + i.amount, 0)), note: `${open.length} ${open.length === 1 ? "invoice" : "invoices"}` },
    { id: "due-soon", label: "Due in the next 7 days", value: money(dueSoon.reduce((a, i) => a + i.amount, 0)), note: dueSoon.length ? `${dueSoon.length} ${dueSoon.length === 1 ? "invoice" : "invoices"}` : "Nothing due" },
    { id: "paid-total", label: "Paid", value: money(paid.reduce((a, i) => a + i.amount, 0)), note: "Card on file, Visa 4242" },
  ];
  return (
    <>
      <PageHeader title="Invoices" sub="Invoices billed to Steep Studio LLC, including those from partner sellers." />
      <section aria-label="Account summary" className="card mb-5 grid grid-cols-3 divide-x divide-line" id="account-summary">
        {figures.map((f) => (
          <div key={f.id} className="px-5 py-4">
            <div className="text-[11px] font-semibold uppercase tracking-[0.06em] text-muted">{f.label}</div>
            <div className="mt-1 text-xl font-semibold tabular" id={f.id}>{f.value}</div>
            <div className="text-[12px] text-muted">{f.note}</div>
          </div>
        ))}
      </section>
      <div className="card">
        <table className="table" id="invoices-table">
          <thead><tr><th>Invoice</th><th>Bill from</th><th>Description</th><th>Issued</th><th>Due</th><th className="num">Amount</th><th>Status</th><th className="w-20" /></tr></thead>
          <tbody>
            {rows.map((i) => (
              <tr key={i.id} id={`invoice-${i.number}`} data-payee={i.payee} data-amount={i.amount.toFixed(2)} data-status={i.status}>
                <td><Link href={`/primitive/invoices/${i.id}`} className="link font-mono text-[13px]">{i.number}</Link></td>
                <td className="whitespace-nowrap font-medium">{i.payee}</td>
                <td className="max-w-[180px] truncate text-muted" title={i.description}>{i.description}</td>
                <td className="whitespace-nowrap text-muted">{fmtDate(i.issued).replace(/, \d{4}$/, "")}</td>
                <td className="whitespace-nowrap">{fmtDate(i.due).replace(/, \d{4}$/, "")}</td>
                <td className="num font-medium">{money(i.amount)}</td>
                <td><Status value={i.status} /></td>
                <td className="text-right">
                  {i.status === "Open" ? <Link href={`/primitive/invoices/${i.id}`} className="btn btn-sm" id={`pay-${i.number}`}>Pay</Link> : null}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
