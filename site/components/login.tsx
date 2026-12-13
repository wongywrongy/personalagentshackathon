import { loginAction } from "@/lib/auth-actions";
import type { AppId } from "@/lib/auth";
import { CheckboxField } from "./ui";

export function LoginPage({
  app,
  home,
  brand,
  mark,
  tagline,
  error,
}: {
  app: AppId;
  home: string;
  brand: string;
  mark: React.ReactNode;
  tagline: string;
  error?: boolean;
}) {
  const action = loginAction.bind(null, app, home);
  return (
    <main data-brand={app} className="flex min-h-screen items-center justify-center px-4">
      <div className="w-full max-w-[360px]">
        <div className="mb-8 flex items-center gap-2.5">
          {mark}
          <span className="text-[15px] font-semibold tracking-tight">{brand}</span>
        </div>
        <h1 className="text-lg font-semibold tracking-tight">Sign in</h1>
        <p className="mt-1 text-sm text-muted">{tagline}</p>
        <form action={action} id="login-form" className="mt-6 flex flex-col gap-4">
          {error ? (
            <div role="alert" id="login-error" className="alert alert-error">
              That email and password don&apos;t match.
            </div>
          ) : null}
          <div className="field">
            <label htmlFor="email" className="label">Email</label>
            <input id="email" name="email" type="email" autoComplete="username" required className="input" />
          </div>
          <div className="field">
            <label htmlFor="password" className="label">Password</label>
            <input id="password" name="password" type="password" autoComplete="current-password" required className="input" />
          </div>
          <CheckboxField id="remember" name="remember" value="on" label="Remember me" />
          <button type="submit" id="sign-in" className="btn btn-primary mt-1 w-full">
            Sign in
          </button>
        </form>
      </div>
    </main>
  );
}
