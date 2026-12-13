import Link from "next/link";
import { RunView } from "@/components/run-view";
import { SCENARIOS } from "@/lib/seed";
import { getState } from "@/lib/store";
import { PRODUCT_NAME } from "@/lib/brand";

export const dynamic = "force-dynamic";

const APPS = [
  { href: "/trace", name: "Trace HQ", what: "Back office: inbox, bookings, itinerary, inventory, rules, payments", login: "ops@steepstudio.test / trace-ops-2026" },
  { href: "/primitive", name: "Primitive Wholesale Inc.", what: "Supplier portal: catalog, cart, invoices, pay", login: "buyer@steepstudio.test / primitive-2026" },
  { href: "/smol", name: "Smol Teams", what: "Staff: team availability, shifts, messages", login: "manager@steepstudio.test / smol-2026" },
];

export default async function Home() {
  const s = await getState();
  return (
    <div className="bg-[#F6F4EE]">
      <RunView dev={process.env.NODE_ENV !== "production"} />
      <main className="mx-auto max-w-3xl px-6 pb-16 pt-4" id="sandbox">
        <h2 className="text-sm font-semibold">{PRODUCT_NAME} sandbox</h2>
        <p className="page-sub">
          Three fake apps the agent works in. Current scenario: <code id="current-scenario" className="font-mono">{s.scenario}</code>
        </p>
        <div className="card mt-4">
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
          JSON: <Link className="link" href="/api/state">/api/state</Link> · <Link className="link" href="/api/run">/api/run</Link> · <Link className="link" href="/api/requests">/api/requests</Link>
        </p>
      </main>
    </div>
  );
}
