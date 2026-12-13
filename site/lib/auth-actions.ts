"use server";
import { redirect } from "next/navigation";
import { signIn, signOut, type AppId } from "./auth";

export async function loginAction(app: AppId, home: string, formData: FormData) {
  const ok = await signIn(app, String(formData.get("email") ?? ""), String(formData.get("password") ?? ""), formData.get("remember") === "on");
  if (!ok) redirect(`/${app}/login?error=1`);
  redirect(home);
}

export async function logoutAction(app: AppId) {
  await signOut(app);
  redirect(`/${app}/login`);
}
