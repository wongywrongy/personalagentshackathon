import { redirect } from "next/navigation";
import { LoginPage } from "@/components/login";
import { SmolMark } from "@/components/marks";
import { isSignedIn } from "@/lib/auth";

export const metadata = { title: "Sign in · Smol Teams" };

export default async function Page({ searchParams }: PageProps<"/smol/login">) {
  if (await isSignedIn("smol")) redirect("/smol/team");
  const sp = await searchParams;
  return <LoginPage app="smol" home="/smol/team" brand="Smol Teams" mark={<SmolMark />} tagline="Scheduling and team chat." error={sp.error === "1"} />;
}
