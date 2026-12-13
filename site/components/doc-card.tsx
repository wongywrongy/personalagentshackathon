import { HandRule } from "@/components/hand";

/** One document layout for the client invoice, the supplier receipt and refused / skipped supplier bills.
 *  Every value comes from state; a field that isn't there is left out, never filled in. */
export type DocLine = { item: string; qty: number; unit: number; amount: number };
export type DocCardProps = {
  kind: "invoice" | "receipt" | "refused" | "skipped";
  number?: string | null;
  status?: "paid" | "sent" | "not paid" | "skipped";
  parties?: { label: string; lines: (string | null | undefined)[] }[];
  dates?: { label: string; value?: string | null }[];
  lines?: DocLine[] | null;
  totals?: { label: string; value: number; strong?: boolean }[];
  why?: string | null;
  foot?: React.ReactNode;
  id?: string;
  pillId?: string;
  linesId?: string;
  totalId?: string;
  children?: React.ReactNode;
};

export const money2 = (n: number) => `$${n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
export const day = (iso?: string | null) => {
  if (!iso) return null;
  const d = /^\d{4}-\d\d-\d\d$/.test(iso) ? new Date(`${iso}T12:00:00Z`) : new Date(iso);
  return isNaN(+d) ? null : d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "America/Los_Angeles" });
};

const TITLE = { invoice: "invoice", receipt: "receipt", refused: "bill refused", skipped: "bill skipped" };

export function DocCard({ kind, number, status, parties, dates, lines, totals, why, foot, id, pillId, linesId, totalId, children }: DocCardProps) {
  const ps = (parties ?? []).map((p) => ({ ...p, lines: p.lines.filter(Boolean) as string[] })).filter((p) => p.lines.length);
  const ds = (dates ?? []).filter((d) => d.value);
  return (
    <div className={`dc dc-${kind}`} id={id}>
      <style>{CSS}</style>
      <div className="dc-head">
        <div>
          <div className="dc-title">{TITLE[kind]}</div>
          {number ? <div className="dc-num">{number}</div> : null}
        </div>
        {status ? <span className={`dc-pill dc-p-${status.replace(" ", "-")}`} id={pillId}>{status === "paid" ? "paid ✓" : status}</span> : null}
      </div>
      <div className="dc-rule"><HandRule width={400} seed={kind.length * 0.7} /></div>
      {ps.length ? (
        <div className="dc-parties">
          {ps.map((p) => (
            <div key={p.label}><div className="dc-lbl">{p.label}</div><div className="dc-val">{p.lines.map((l, i) => <div key={i}>{l}</div>)}</div></div>
          ))}
        </div>
      ) : null}
      {ds.length ? (
        <div className="dc-dates">
          {ds.map((d) => <div key={d.label}><div className="dc-lbl">{d.label}</div><div className="dc-val dc-mono">{d.value}</div></div>)}
        </div>
      ) : null}
      {lines?.length ? (
        <table className="dc-li" id={linesId}>
          <thead><tr><th className="dc-n">#</th><th>item</th><th className="r">qty</th><th className="r">unit price</th><th className="r">amount</th></tr></thead>
          <tbody>
            {lines.map((l, i) => (
              <tr key={i}>
                <td className="dc-mono dc-sec">{String(i + 1).padStart(2, "0")}</td>
                <td>{l.item}</td>
                <td className="r dc-mono">{l.qty}</td>
                <td className="r dc-mono">{money2(l.unit)}</td>
                <td className="r dc-mono">{money2(l.amount)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : null}
      {totals?.length ? (
        <div className="dc-totals">
          {totals.map((t) => (
            <div key={t.label} className={t.strong ? "dc-strong" : ""}><span>{t.label}</span><span className="dc-mono" id={t.strong ? totalId : undefined}>{money2(t.value)}</span></div>
          ))}
        </div>
      ) : null}
      {why ? <div className="dc-why"><b>why:</b> {why}</div> : null}
      {children}
      {foot ? <div className="dc-foot">{foot}</div> : null}
    </div>
  );
}

const CSS = `
.dc{background:#fff;border:1.8px solid #1A1A1A;border-radius:22px;padding:24px 26px;box-sizing:border-box;color:#1A1A1A;font-size:15px;line-height:21px;font-weight:300;letter-spacing:.02em}
.dc-refused{border-color:#B42318}
.dc-head{display:flex;align-items:flex-start;justify-content:space-between;gap:12px}
.dc-title{font-family:var(--font-gaegu),cursive;font-weight:700;font-size:36px;line-height:36px;letter-spacing:.04em}
.dc-refused .dc-title,.dc-skipped .dc-title{font-size:30px;line-height:32px}
.dc-num,.dc-mono{font-family:var(--font-geist-mono),ui-monospace,monospace;font-variant-numeric:tabular-nums;letter-spacing:0}
.dc-num{font-size:14px;color:#5C5C57;margin-top:4px}
.dc-pill{flex:none;font-family:var(--font-gaegu),cursive;font-size:19px;line-height:28px;padding:0 12px;border:1.8px solid #1A1A1A;border-radius:999px;white-space:nowrap}
.dc-p-paid{border-color:#4F6B1F;color:#4F6B1F;background:#F1F6E4}
.dc-p-not-paid{border-color:#B42318;color:#B42318}
.dc-rule{margin-top:10px;overflow:hidden}
.dc-parties{display:flex;gap:32px;margin:16px 0 6px}
.dc-parties>div{flex:1;min-width:0;overflow-wrap:anywhere}
.dc-dates{display:flex;flex-wrap:wrap;gap:8px 28px;margin:8px 0 12px}
.dc-lbl{font-size:12px;line-height:16px;letter-spacing:.06em;text-transform:uppercase;color:#5C5C57;font-weight:500}
.dc-val{margin-top:3px;font-weight:400}
.dc-li{width:100%;border-collapse:collapse;margin-top:6px}
.dc-li th{font-size:12px;letter-spacing:.06em;text-transform:uppercase;color:#5C5C57;font-weight:500;text-align:left;padding:8px 0;border-bottom:1.5px solid #1A1A1A}
.dc-li td{padding:9px 0;border-bottom:1px solid #E4E3DC;vertical-align:top;font-weight:400}
.dc-li .r{text-align:right;padding-left:10px}
.dc-li .dc-n{width:30px}
.dc-sec{color:#5C5C57}
.dc-totals{margin-left:auto;width:min(300px,100%);margin-top:10px}
.dc-totals>div{display:flex;justify-content:space-between;gap:12px;padding:4px 0}
.dc-totals>div>span:first-child{color:#5C5C57}
.dc-totals .dc-strong{padding-top:8px;margin-top:4px;border-top:1.5px solid #1A1A1A}
.dc-totals .dc-strong>span:first-child{font-family:var(--font-gaegu),cursive;font-weight:700;font-size:26px;color:#1A1A1A}
.dc-totals .dc-strong .dc-mono{font-size:21px;font-weight:500}
.dc-why{margin-top:14px;padding:12px 14px;border-radius:14px;background:#FDF1EF;font-weight:400}
.dc-why b{font-weight:500;color:#B42318}
.dc-skipped .dc-why{background:#F4F3EE}
.dc-skipped .dc-why b{color:#1A1A1A}
.dc-foot{margin-top:12px;font-size:13px;line-height:18px;color:#5C5C57}
`;
