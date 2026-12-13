import { loginAction } from "@/lib/auth-actions";
import type { AppId } from "@/lib/auth";
import { PrimitiveMark, SmolMark, TraceMark } from "./marks";
import { CheckboxField } from "./ui";

const COPY: Record<AppId, { brand: string; title: string; tagline: string }> = {
  trace: { brand: "Trace HQ", title: "Sign in to Trace HQ", tagline: "Bookings, stock and spend for your events business." },
  primitive: { brand: "Primitive Wholesale", title: "Trade account sign in", tagline: "Wholesale tea, milk and service supplies." },
  smol: { brand: "smol teams", title: "Welcome back", tagline: "Shifts and chat for small crews." },
};

function Form({ app, home, error }: { app: AppId; home: string; error?: boolean }) {
  const action = loginAction.bind(null, app, home);
  return (
    <form action={action} id="login-form" className="flex flex-col gap-4">
      {error ? (
        <div role="alert" id="login-error" className="alert alert-error pop">
          That email and password don&apos;t match.
        </div>
      ) : null}
      <div className="field">
        <label htmlFor="email" className="label">Email</label>
        <input id="email" name="email" type="email" autoComplete="username" required className="input h-10" />
      </div>
      <div className="field">
        <label htmlFor="password" className="label">Password</label>
        <input id="password" name="password" type="password" autoComplete="current-password" required className="input h-10" />
      </div>
      <CheckboxField id="remember" name="remember" value="on" label="Remember me" />
      <button type="submit" id="sign-in" className="btn btn-primary mt-1 h-10 w-full">
        Sign in
      </button>
    </form>
  );
}

export function LoginPage({ app, home, error }: { app: AppId; home: string; error?: boolean; brand?: string; mark?: React.ReactNode; tagline?: string }) {
  const c = COPY[app];

  if (app === "trace") {
    return (
      <main data-brand="trace" className="grid min-h-screen grid-cols-[1.1fr_1fr] bg-surface">
        <section className="relative flex flex-col justify-between overflow-hidden bg-[#0a0a0a] p-12 text-white">
          <div className="flex items-center gap-2.5"><TraceMark /><span className="text-[15px] font-semibold">Trace HQ</span></div>
          <div>
            <h2 className="max-w-md text-[34px] font-semibold leading-[1.1] tracking-tight">Every booking, order and shift, in one place.</h2>
            <ul className="stagger mt-10 flex max-w-md flex-col gap-2.5 text-sm" aria-hidden="true">
              {[
                ["New inquiry", "Northwind Labs · 120 guests"],
                ["Invoice paid", "Primitive Wholesale Inc. · $38.45"],
                ["Shift confirmed", "Jordan Reyes · Sat 11:30 am"],
              ].map(([a, b]) => (
                <li key={a} className="flex items-center gap-3 rounded-lg border border-white/10 bg-white/[0.04] px-4 py-3">
                  <span className="size-1.5 rounded-full bg-[#4ade80]" />
                  <span className="font-medium">{a}</span>
                  <span className="text-white/65">{b}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="text-[12px] text-white/60">Trace HQ for Steep Studio</div>
        </section>
        <section className="flex items-center justify-center px-8">
          <div className="page-enter w-full max-w-[360px]">
            <h1 className="text-2xl font-semibold tracking-tight">{c.title}</h1>
            <p className="mt-1.5 mb-7 text-sm text-muted">{c.tagline}</p>
            <Form app={app} home={home} error={error} />
          </div>
        </section>
      </main>
    );
  }

  if (app === "primitive") {
    return (
      <main data-brand="primitive" className="min-h-screen">
        <header className="border-b-[3px] border-[#c2410c] bg-[#13283b]">
          <div className="mx-auto flex h-16 max-w-[1120px] items-center gap-2.5 px-6 text-white">
            <PrimitiveMark />
            <span className="leading-tight"><span className="block text-[15px] font-semibold">Primitive Wholesale</span><span className="block text-[11px] uppercase tracking-[0.08em] text-white/55">Café and tea supply</span></span>
          </div>
        </header>
        <div className="mx-auto grid max-w-[1120px] grid-cols-[400px_1fr] gap-10 px-6 py-16">
          <div className="card page-enter p-8">
            <h1 className="text-xl font-semibold">{c.title}</h1>
            <p className="mt-1 mb-6 text-sm text-muted">{c.tagline}</p>
            <Form app={app} home={home} error={error} />
          </div>
          <div className="stagger flex flex-col gap-4 pt-2">
            <div className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted">Trade desk notices</div>
            {[
              ["Back in stock", "Ceremonial grade matcha, Uji, 100 g tins. Limit 12 per account."],
              ["Holiday cutoff", "Orders placed by Dec 18 deliver before Dec 24 in San Francisco."],
              ["Net 14 terms", "Invoices are payable by card or ACH from the Invoices page."],
            ].map(([t, d]) => (
              <div key={t} className="border-l-[3px] border-[#c2410c] bg-surface px-5 py-4">
                <div className="text-sm font-semibold">{t}</div>
                <div className="mt-1 text-sm text-muted">{d}</div>
              </div>
            ))}
          </div>
        </div>
      </main>
    );
  }

  return (
    <main data-brand="smol" className="flex min-h-screen items-center justify-center bg-[#f4effa] px-4">
      <div className="page-enter w-full max-w-[400px] rounded-[20px] bg-surface p-9 shadow-[0_20px_60px_-30px_rgb(60_20_110/0.35)]">
        <div className="mb-8 flex items-center gap-2.5"><SmolMark /><span className="text-[17px] font-bold tracking-tight">smol teams</span></div>
        <h1 className="text-2xl font-bold tracking-tight">{c.title}</h1>
        <p className="mt-1.5 mb-7 text-sm text-muted">{c.tagline}</p>
        <Form app={app} home={home} error={error} />
        <div className="mt-8 flex items-center gap-3 border-t border-line pt-6 text-[13px] text-muted" aria-hidden="true">
          <div className="flex -space-x-2">
            {[["MP", "#c2410c"], ["JR", "#0f766e"], ["PS", "#6d3fc0"], ["SO", "#475569"]].map(([i, c2]) => (
              <span key={i} className="scale-in grid size-7 place-items-center rounded-full border-2 border-white text-[10px] font-semibold text-white" style={{ background: c2 }}>{i}</span>
            ))}
          </div>
          Your crew at Steep Studio
        </div>
      </div>
    </main>
  );
}
