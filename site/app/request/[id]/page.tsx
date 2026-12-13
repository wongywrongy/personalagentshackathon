import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CheckboxField, SelectField } from "@/components/ui";
import { HandRule } from "@/components/hand";
import { getState } from "@/lib/store";
import type { RequestField } from "@/lib/types";
import { submitForm } from "./actions";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Steep Studio · a few details" };

const INPUT: Record<string, string> = { date: "date", time: "time", number: "number" };
const WIDE = new Set(["location", "notes", "package"]);

function FieldInput({ f }: { f: RequestField }) {
  const id = `req-${f.id}`;
  if (f.type === "choice" && f.options?.length)
    return <SelectField id={id} name={f.id} label={f.label} items={f.options} required={f.required} />;
  if (f.type === "toggle") return <CheckboxField id={id} name={f.id} value="on" label={f.label} />;
  return (
    <div className="field">
      <label htmlFor={id} className="label">{f.label}</label>
      <input id={id} name={f.id} className="input" type={INPUT[f.type] ?? "text"} required={f.required} min={f.type === "number" ? 1 : undefined}
        placeholder={f.id === "location" ? "Street, city" : undefined} />
    </div>
  );
}

export default async function Page({ params, searchParams }: PageProps<"/request/[id]">) {
  const { id } = await params;
  const sp = await searchParams;
  const rec = (await getState()).requests.find((r) => r.id === id);
  if (!rec) notFound();
  const first = rec.clientName.split(/\s+/)[0] || "there";
  const done = rec.status === "submitted";
  const toggles = rec.fields.filter((f) => f.type === "toggle");
  const rest = rec.fields.filter((f) => f.type !== "toggle");

  return (
    <div data-brand="trace" className="rq"
      style={{ background: "#FFFFFF", ["--accent" as string]: "#6E8F2F", ["--primary" as string]: "#1A1A1A", ["--ui-ring" as string]: "#6E8F2F" }}>
      <style>{RQ_CSS}</style>
      <main className="rq-main">
        <div className="rq-brand">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/brand/mark.svg" alt="" width={32} height={32} />
          <span className="rq-word">steep studio</span>
          <span className="rq-muted">· matcha catering</span>
        </div>
        {done ? (
          <div id="request-thanks">
            <h1 className="rq-h1">thanks, {first.toLowerCase()}</h1>
            <HandRule width={560} seed={1.7} />
            <p className="rq-p">
              {sp.sent ? "That's everything we need. We're booking it now, and a confirmation and itinerary will follow by email." : `This form (${rec.id}) was already sent. We're on it.`}
            </p>
          </div>
        ) : (
          <form action={submitForm.bind(null, rec.id)} id="request-form">
            <p className="rq-muted">{rec.company ? `For ${rec.company}` : "Your event"} · {rec.id}</p>
            <h1 className="rq-h1">just a few details</h1>
            <HandRule width={560} seed={1.7} />
            <p className="rq-p">Hi {first}, thanks for reaching out. A couple of things and we can lock in your matcha bar.</p>
            {rec.known.length ? (
              <section className="rq-sec">
                <h2 className="rq-h2">from your email</h2>
                <HandRule width={220} seed={3.1} />
                <ul id="request-known">
                  {rec.known.map((k) => (
                    <li key={k.label} className="rq-known">
                      <span className="rq-tick" aria-hidden="true">
                        <svg width="12" height="12" viewBox="0 0 12 12"><path d="M2.5 6.3 L5 8.6 L9.6 3.4" fill="none" stroke="#1A1A1A" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
                      </span>
                      <span className="rq-muted rq-k">{k.label}</span>
                      <span>{k.value}</span>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}
            <section className="rq-sec">
              <h2 className="rq-h2">what we still need</h2>
              <HandRule width={260} seed={4.4} />
              <div className="rq-grid">
                {rest.map((f) => (
                  <div key={f.id} className={WIDE.has(f.id) ? "rq-wide" : ""}><FieldInput f={f} /></div>
                ))}
              </div>
              {toggles.length ? <div className="rq-toggles">{toggles.map((f) => <FieldInput key={f.id} f={f} />)}</div> : null}
            </section>
            <button type="submit" id="submit-request" className="rq-btn">send it over</button>
          </form>
        )}
        <p className="rq-foot">Sent by matchaNotté, Steep Studio&apos;s booking assistant.</p>
      </main>
    </div>
  );
}

const RQ_CSS = `
.rq{min-height:100vh;color:#1A1A1A;font-family:var(--font-outfit),system-ui,sans-serif;font-weight:300;letter-spacing:.03em;font-size:15px;padding:64px}
.rq-main{max-width:560px;margin:0 auto}
.rq-brand{display:flex;align-items:center;gap:10px;margin-bottom:48px}
.rq-word{font-family:var(--font-gaegu),cursive;font-size:30px;letter-spacing:.05em}
.rq-muted{color:#8A8A8A;font-size:13px}
.rq-h1{font-family:var(--font-gaegu),cursive;font-weight:400;font-size:52px;line-height:52px;letter-spacing:.05em;margin:6px 0 8px}
.rq-h2{font-family:var(--font-gaegu),cursive;font-weight:400;font-size:26px;letter-spacing:.04em;margin:0 0 4px}
.rq-p{margin:20px 0 0;line-height:23px;color:#1A1A1A}
.rq-sec{margin-top:44px}
.rq-known{display:flex;align-items:center;gap:12px;padding:10px 0;border-bottom:1px solid #ECECEC;font-size:14px}
.rq-k{width:110px;flex:none;font-size:14px}
.rq-tick{width:20px;height:20px;flex:none;border-radius:50%;background:#B9D17E;border:1.4px solid #1A1A1A;display:flex;align-items:center;justify-content:center}
.rq-grid{display:grid;grid-template-columns:1fr 1fr;gap:20px 20px;margin-top:20px}
.rq-wide{grid-column:span 2}
.rq-toggles{display:flex;flex-direction:column;gap:12px;margin-top:20px}
.rq .label{font-family:var(--font-gaegu),cursive;font-size:20px;font-weight:400;letter-spacing:.04em;color:#1A1A1A;text-transform:lowercase}
.rq .input,.rq [data-testid^="req-"]:not([role="checkbox"]):not(button[type="submit"]){border:1.5px solid #1A1A1A!important;border-radius:12px!important;height:44px;background:#fff;box-shadow:none!important;font-family:inherit;font-weight:300;letter-spacing:.03em;font-size:15px}
.rq [role="checkbox"]{border:1.5px solid #1A1A1A!important;border-radius:6px!important}
.rq-btn{margin-top:40px;width:100%;height:52px;border-radius:999px;background:#B9D17E;color:#1A1A1A;border:1.6px solid #1A1A1A;font-family:var(--font-gaegu),cursive;font-size:24px;letter-spacing:.05em;cursor:pointer;transition:transform .2s,background .2s}
.rq-btn:hover{background:#AFC873;transform:translateY(-1px)}
.rq-foot{margin-top:48px;text-align:center;color:#8A8A8A;font-size:12px}
@media (max-width:640px){.rq{padding:32px 20px}.rq-grid{grid-template-columns:1fr}.rq-wide{grid-column:auto}.rq-h1{font-size:40px;line-height:42px}}
`;
