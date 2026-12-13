import Link from "next/link";
import { SCENARIOS } from "@/lib/seed";
import { getState } from "@/lib/store";
import { PRODUCT_NAME } from "@/lib/brand";

export const dynamic = "force-dynamic";

const APPS = [
  { href: "/hojicha", name: "Hojicha HQ", what: "Back office: inbox, bookings, itinerary, inventory, rules, payments", login: "ops@steepstudio.test / hojicha-ops-2026" },
  { href: "/oolong", name: "Oolong & Co. Wholesale", what: "Supplier portal: catalog, cart, invoices, pay", login: "buyer@steepstudio.test / oolong-2026" },
  { href: "/jasmine", name: "Jasmine Teams", what: "Staff: team availability, shifts, messages", login: "manager@steepstudio.test / jasmine-2026" },
];

export default async function Home() {
  const s = await getState();
  return (
    <main className="mx-auto max-w-3xl px-6 py-14">
      <h1 className="page-title">{PRODUCT_NAME} sandbox</h1>
      <p className="page-sub">
        Three fake apps the agent works in. Current scenario: <code id="current-scenario" className="font-mono">{s.scenario}</code>
      </p>
      <div className="card mt-8">
        <table className="table">
          <thead>
            <tr><th>App</th><th>What it holds</th><th>Sign-in</th></tr>
          </thead>
          <tbody>
            {APPS.map((a) => (
              <tr key={a.href}>
                <td><Link className="link" href={a.href}>{a.name}</Link></td>
                <td className="text-muted">{a.what}</td>
                <td className="font-mono text-[12px]">{a.login}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <h2 className="mt-10 text-sm font-semibold">Reset to a scenario</h2>
      <div className="card mt-3">
        <table className="table">
          <tbody>
            {Object.entries(SCENARIOS).map(([name, desc]) => (
              <tr key={name}>
                <td className="w-40 font-mono text-[13px]">{name}</td>
                <td className="text-muted">{desc}</td>
                <td className="w-24 text-right">
                  <form action={`/api/reset?scenario=${name}&redirect=1`} method="post">
                    <button className="btn btn-sm" type="submit" id={`reset-${name}`}>Reset</button>
                  </form>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-6 text-[13px] text-muted">
        JSON: <Link className="link" href="/api/state">/api/state</Link>
      </p>
    </main>
  );
}
