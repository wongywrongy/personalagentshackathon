import { redirect } from "next/navigation";
import { LoginPage } from "@/components/login";
import { OolongMark } from "@/components/marks";
import { isSignedIn } from "@/lib/auth";

export const metadata = { title: "Sign in · Oolong & Co. Wholesale" };

export default async function Page({ searchParams }: PageProps<"/oolong/login">) {
  if (await isSignedIn("oolong")) redirect("/oolong/catalog");
  const sp = await searchParams;
  return <LoginPage app="oolong" home="/oolong/catalog" brand="Oolong & Co. Wholesale" mark={<OolongMark />} tagline="Wholesale tea, milk and service supplies." error={sp.error === "1"} />;
}
