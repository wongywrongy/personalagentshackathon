import { isScenario, SCENARIOS } from "@/lib/seed";
import { resetState } from "@/lib/store";

export const dynamic = "force-dynamic";

/** POST /api/reset?scenario=<name>  (also accepts JSON {"scenario": "<name>"}) */
export async function POST(req: Request) {
  const url = new URL(req.url);
  let scenario = url.searchParams.get("scenario") ?? "";
  if (!scenario && req.headers.get("content-type")?.includes("application/json")) {
    scenario = String((await req.json().catch(() => ({})))?.scenario ?? "");
  }
  scenario ||= "baseline";
  if (!isScenario(scenario)) {
    return Response.json({ error: `Unknown scenario "${scenario}"`, scenarios: Object.keys(SCENARIOS) }, { status: 400 });
  }
  const token = process.env.SANDBOX_ADMIN_TOKEN;
  if (token && req.headers.get("authorization") !== `Bearer ${token}` && url.searchParams.get("token") !== token && !url.searchParams.has("redirect")) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }
  const s = await resetState(scenario);
  if (url.searchParams.has("redirect")) return Response.redirect(new URL("/", url), 303);
  return Response.json({ ok: true, scenario: s.scenario, seededAt: s.seededAt });
}

export async function GET() {
  return Response.json({ usage: "POST /api/reset?scenario=<name>", scenarios: SCENARIOS });
}
