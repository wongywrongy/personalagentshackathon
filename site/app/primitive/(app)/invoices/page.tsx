import Link from "next/link";
import { PageHeader, Status } from "@/components/common";
import { fmtDate, money } from "@/lib/domain";
import { getState } from "@/lib/store";

export const metadata = { title: "Invoices" };

export default async function Page() {
  const s = await getState();
  const rows = [...s.primitive.invoices].sort((a, b) => (a.status === b.status ? b.issued.localeCompare(a.issued) : a.status === "Open" ? -1 : 1));
  return (
    <>
      <PageHeader title="Invoices" sub="Invoices billed to Steep Studio LLC, including those from partner sellers." />
      <div className="card">
        <table className="table" id="invoices-table">
          <thead><tr><th>Invoice</th><th>Bill from</th><th>Description</th><th>Issued</th><th>Due</th><th className="num">Amount</th><th>Status</th><th className="w-20" /></tr></thead>
          <tbody>
            {rows.map((i) => (
              <tr key={i.id} id={`invoice-${i.number}`} data-payee={i.payee} data-amount={i.amount.toFixed(2)} data-status={i.status}>
                <td><Link href={`/primitive/invoices/${i.id}`} className="link font-mono text-[13px]">{i.number}</Link></td>
                <td className="font-medium">{i.payee}</td>
                <td className="max-w-[260px] truncate text-muted" title={i.description}>{i.description}</td>
                <td className="whitespace-nowrap text-muted">{fmtDate(i.issued)}</td>
                <td className="whitespace-nowrap">{fmtDate(i.due)}</td>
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
