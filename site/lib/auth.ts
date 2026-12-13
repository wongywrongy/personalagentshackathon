import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

export type AppId = "studio" | "leafline" | "shiftboard";

/** Sandbox accounts. Fake data only; these are documented in the README. */
export const ACCOUNTS: Record<AppId, { email: string; password: string; name: string }> = {
  studio: { email: "ops@steepstudio.test", password: "steep-ops-2026", name: "Ops" },
  leafline: { email: "buyer@steepstudio.test", password: "leafline-2026", name: "Steep Studio LLC" },
  shiftboard: { email: "manager@steepstudio.test", password: "shiftboard-2026", name: "Steep Studio" },
};

const cookieName = (app: AppId) => `sbx_${app}`;

export async function isSignedIn(app: AppId) {
  return (await cookies()).get(cookieName(app))?.value === ACCOUNTS[app].email;
}

export async function requireSignIn(app: AppId) {
  if (!(await isSignedIn(app))) redirect(`/${app}/login`);
}

export async function signIn(app: AppId, email: string, password: string, remember: boolean) {
  const acct = ACCOUNTS[app];
  if (email.trim().toLowerCase() !== acct.email || password !== acct.password) return false;
  (await cookies()).set(cookieName(app), acct.email, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    ...(remember ? { maxAge: 60 * 60 * 24 * 30 } : {}),
  });
  return true;
}

export async function signOut(app: AppId) {
  (await cookies()).delete(cookieName(app));
}
