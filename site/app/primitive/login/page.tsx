import { redirect } from "next/navigation";
import { LoginPage } from "@/components/login";
import { PrimitiveMark } from "@/components/marks";
import { isSignedIn } from "@/lib/auth";

export const metadata = { title: "Sign in · Primitive Wholesale Inc." };

export default async function Page({ searchParams }: PageProps<"/primitive/login">) {
  if (await isSignedIn("primitive")) redirect("/primitive/catalog");
  const sp = await searchParams;
  return <LoginPage app="primitive" home="/primitive/catalog" brand="Primitive Wholesale Inc." mark={<PrimitiveMark />} tagline="Wholesale tea, milk and service supplies." error={sp.error === "1"} />;
}
