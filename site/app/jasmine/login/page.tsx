import { redirect } from "next/navigation";
import { LoginPage } from "@/components/login";
import { JasmineMark } from "@/components/marks";
import { isSignedIn } from "@/lib/auth";

export const metadata = { title: "Sign in · Jasmine Teams" };

export default async function Page({ searchParams }: PageProps<"/jasmine/login">) {
  if (await isSignedIn("jasmine")) redirect("/jasmine/team");
  const sp = await searchParams;
  return <LoginPage app="jasmine" home="/jasmine/team" brand="Jasmine Teams" mark={<JasmineMark />} tagline="Scheduling and team chat." error={sp.error === "1"} />;
}
