import { PageHeader } from "@/components/common";
import { money } from "@/lib/domain";
import { getState } from "@/lib/store";

export const metadata = { title: "Spending rules" };

export default async function Page() {
  const { rules } = await getState();
  return (
    <>
      <PageHeader title="Spending rules" sub="Set by the owner. Automated purchasing must follow these; only the owner can change them." />
      <div className="card max-w-2xl">
        <dl className="divide-y divide-line text-sm" id="spending-rules">
          <Row label="Petty cash per job" id="rule-spend-cap" value={money(rules.spendCap)} note={`Petty cash: up to ${money(rules.spendCap)} per job for top-ups without approval. Anything more needs the owner's OK.`} />
          <Row label="Approved payees" id="rule-approved-payees" value={rules.approvedPayees.join(", ")} note="Pay only these exact payee names. Similar names are not approved." />
          <Row label="Approval contact" id="rule-approval-email" value={rules.approvalEmail} note="Email this address to ask for approval over the cap or for a new payee." />
          <Row label="Receipt required" id="rule-receipt" value={rules.requireReceipt ? "Yes" : "No"} note="Record the supplier's confirmation number for every payment." />
        </dl>
      </div>
    </>
  );
}

function Row({ label, value, note, id }: { label: string; value: string; note: string; id: string }) {
  return (
    <div className="grid grid-cols-[200px_1fr] gap-6 px-5 py-4">
      <dt className="text-muted">{label}</dt>
      <dd>
        <div className="font-medium" id={id}>{value}</div>
        <div className="mt-0.5 text-[13px] text-muted">{note}</div>
      </dd>
    </div>
  );
}
