import { redirect } from "next/navigation";
import { LoginPage } from "@/components/login";
import { HojichaMark } from "@/components/marks";
import { isSignedIn } from "@/lib/auth";

export const metadata = { title: "Sign in · Hojicha HQ" };

export default async function Page({ searchParams }: PageProps<"/hojicha/login">) {
  if (await isSignedIn("hojicha")) redirect("/hojicha/bookings");
  const sp = await searchParams;
  return <LoginPage app="hojicha" home="/hojicha/bookings" brand="Hojicha HQ" mark={<HojichaMark />} tagline="Back office for events, stock and spending." error={sp.error === "1"} />;
}
