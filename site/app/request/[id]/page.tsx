import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CheckboxField, SelectField } from "@/components/ui";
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
    <div data-brand="trace" className="min-h-screen bg-[#F6F4EE] px-4 py-10 text-[#111110] sm:py-16"
      style={{ background: "#F6F4EE", ["--accent" as string]: "#4E7A2E", ["--primary" as string]: "#111110", ["--ui-ring" as string]: "#4E7A2E" }}>
      <main className="mx-auto w-full max-w-[600px]">
        <div className="mb-6 flex items-center gap-2.5">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/brand/mark.svg" alt="" width={28} height={28} />
          <span className="text-[15px] font-semibold tracking-tight">Steep Studio</span>
          <span className="text-[13px] text-[#77766F]">· matcha catering</span>
        </div>
        <section className="rounded-xl border border-[#E2E0D7] bg-white px-6 py-7 sm:px-8">
          {done ? (
            <div id="request-thanks">
              <h1 className="text-xl font-semibold tracking-tight">Thanks, {first}. That&apos;s everything we need.</h1>
              <p className="mt-2 text-sm text-[#77766F]">
                {sp.sent ? "We're booking it now. A confirmation and itinerary will follow by email." : `This form (${rec.id}) was already sent. We're on it.`}
              </p>
            </div>
          ) : (
            <form action={submitForm.bind(null, rec.id)} className="flex flex-col gap-5" id="request-form">
              <div>
                <p className="text-[13px] text-[#77766F]">{rec.company ? `For ${rec.company}` : "Your event"} · {rec.id}</p>
                <h1 className="mt-1 text-xl font-semibold tracking-tight">Just a few details, {first}</h1>
              </div>
              {rec.known.length ? (
                <div>
                  <p className="mb-1 text-[11px] font-semibold uppercase tracking-[.08em] text-[#77766F]">From your email</p>
                  <ul id="request-known">
                    {rec.known.map((k) => (
                      <li key={k.label} className="flex justify-between gap-4 border-t border-[#E2E0D7] py-2 text-sm">
                        <span className="text-[#77766F]">{k.label}</span>
                        <span className="text-right font-medium">{k.value} <span className="text-[#4E7A2E]" aria-hidden="true">✓</span></span>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {rest.map((f) => (
                  <div key={f.id} className={WIDE.has(f.id) ? "sm:col-span-2" : ""}><FieldInput f={f} /></div>
                ))}
              </div>
              {toggles.length ? <div className="flex flex-col gap-2.5">{toggles.map((f) => <FieldInput key={f.id} f={f} />)}</div> : null}
              <button type="submit" id="submit-request" className="btn btn-primary h-11 w-full text-[15px]">Send</button>
            </form>
          )}
        </section>
        <p className="mt-4 text-center text-xs text-[#77766F]">Sent by MatchaNotté, Steep Studio&apos;s booking assistant.</p>
      </main>
    </div>
  );
}
