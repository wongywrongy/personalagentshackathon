import { redirect } from "next/navigation";
import { LoginPage } from "@/components/login";
import { ShiftboardMark } from "@/components/marks";
import { isSignedIn } from "@/lib/auth";

export const metadata = { title: "Sign in · Shiftboard" };

export default async function Page({ searchParams }: PageProps<"/shiftboard/login">) {
  if (await isSignedIn("shiftboard")) redirect("/shiftboard/team");
  const sp = await searchParams;
  return <LoginPage app="shiftboard" home="/shiftboard/team" brand="Shiftboard" mark={<ShiftboardMark />} tagline="Scheduling and team chat." error={sp.error === "1"} />;
}
