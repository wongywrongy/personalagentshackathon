import { redirect } from "next/navigation";
import { LoginPage } from "@/components/login";
import { LeaflineMark } from "@/components/marks";
import { isSignedIn } from "@/lib/auth";

export const metadata = { title: "Sign in · Leafline Supply" };

export default async function Page({ searchParams }: PageProps<"/leafline/login">) {
  if (await isSignedIn("leafline")) redirect("/leafline/catalog");
  const sp = await searchParams;
  return <LoginPage app="leafline" home="/leafline/catalog" brand="Leafline Supply" mark={<LeaflineMark />} tagline="Wholesale tea, milk and service supplies." error={sp.error === "1"} />;
}
