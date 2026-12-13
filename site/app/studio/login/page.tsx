import { redirect } from "next/navigation";
import { LoginPage } from "@/components/login";
import { StudioMark } from "@/components/marks";
import { isSignedIn } from "@/lib/auth";

export const metadata = { title: "Sign in · Steep Studio" };

export default async function Page({ searchParams }: PageProps<"/studio/login">) {
  if (await isSignedIn("studio")) redirect("/studio/bookings");
  const sp = await searchParams;
  return <LoginPage app="studio" home="/studio/bookings" brand="Steep Studio" mark={<StudioMark />} tagline="Back office for events, stock and spending." error={sp.error === "1"} />;
}
