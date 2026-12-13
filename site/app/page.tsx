import Link from "next/link";
import { Home } from "@/components/home";
import { SCENARIOS } from "@/lib/seed";
import { getState } from "@/lib/store";

export const dynamic = "force-dynamic";

const APPS = [
  { href: "/trace", name: "Trace HQ", what: "Back office: inbox, bookings, itinerary, inventory, rules, payments", login: "ops@steepstudio.test / trace-ops-2026" },
  { href: "/primitive", name: "Primitive Wholesale Inc.", what: "Supplier portal: catalog, cart, invoices, pay", login: "buyer@steepstudio.test / primitive-2026" },
  { href: "/smol", name: "Smol Teams", what: "Staff: team availability, shifts, messages", login: "manager@steepstudio.test / smol-2026" },
];

export default async function Page({ searchParams }: PageProps<"/">) {
  const s = await getState();
  const t = (await searchParams).t;
  const sandbox = (
    <div id="sandbox">
      <p className="mt-3 text-[13px]">
        Three fake apps the agent works in. Current scenario: <code id="current-scenario" className="font-mono">{s.scenario}</code>
      </p>
      <table className="table mt-2">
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
      <p className="mt-4 text-[13px] font-semibold">Reset to a scenario (wipes all threads)</p>
      <table className="table mt-1">
        <tbody>
          {Object.entries(SCENARIOS).map(([name, desc]) => (
            <tr key={name}>
              <td className="w-32 font-mono text-[13px]">{name}</td>
              <td className="text-muted">{desc}</td>
              <td className="w-20 text-right">
                <form action={`/api/reset?scenario=${name}&redirect=1`} method="post">
                  <button className="btn btn-sm" type="submit" id={`reset-${name}`}>Reset</button>
                </form>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-4 text-[13px] text-muted">
        JSON: <Link className="link" href="/api/state">/api/state</Link> · <Link className="link" href="/api/runs">/api/runs</Link> · <Link className="link" href="/api/requests">/api/requests</Link>
      </p>
    </div>
  );
  return <Home initialThread={typeof t === "string" ? t : undefined} sandbox={sandbox} />;
}
