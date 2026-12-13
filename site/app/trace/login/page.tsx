import { redirect } from "next/navigation";
import { LoginPage } from "@/components/login";
import { TraceMark } from "@/components/marks";
import { isSignedIn } from "@/lib/auth";

export const metadata = { title: "Sign in · Trace HQ" };

export default async function Page({ searchParams }: PageProps<"/trace/login">) {
  if (await isSignedIn("trace")) redirect("/trace/bookings");
  const sp = await searchParams;
  return <LoginPage app="trace" home="/trace/bookings" brand="Trace HQ" mark={<TraceMark />} tagline="Back office for events, stock and spending." error={sp.error === "1"} />;
}
