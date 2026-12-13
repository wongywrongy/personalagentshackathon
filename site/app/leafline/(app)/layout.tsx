import Link from "next/link";
import { LeaflineMark } from "@/components/marks";
import { AppNav } from "@/components/ui";
import { ACCOUNTS, requireSignIn } from "@/lib/auth";
import { logoutAction } from "@/lib/auth-actions";
import { getState } from "@/lib/store";

export const dynamic = "force-dynamic";
export const metadata = { title: { default: "Leafline Supply", template: "%s · Leafline Supply" } };

export default async function Layout({ children }: LayoutProps<"/leafline">) {
  await requireSignIn("leafline");
  const s = await getState();
  const cartCount = s.leafline.cart.reduce((t, l) => t + l.qty, 0);
  return (
    <div data-brand="leafline" className="min-h-screen bg-[#f6f7f8]">
      <header className="bg-[#16324a]">
        <div className="mx-auto flex max-w-[1120px] items-center gap-8 px-6">
          <Link href="/leafline/catalog" className="flex items-center gap-2.5 text-white">
            <LeaflineMark />
            <span className="text-[15px] font-semibold tracking-tight">Leafline Supply</span>
          </Link>
          <AppNav
            orientation="horizontal"
            items={[
              { href: "/leafline/catalog", label: "Catalog", id: "nav-catalog" },
              { href: "/leafline/cart", label: `Cart (${cartCount})`, id: "nav-cart" },
              { href: "/leafline/orders", label: "Orders", id: "nav-orders" },
              { href: "/leafline/invoices", label: "Invoices", id: "nav-invoices" },
            ]}
          />
          <div className="ml-auto flex items-center gap-4 text-[13px] text-white/70">
            <span>{ACCOUNTS.leafline.name} · Acct 88-1042</span>
            <form action={logoutAction.bind(null, "leafline")}><button type="submit" id="sign-out" className="hover:text-white">Sign out</button></form>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-[1120px] px-6 py-8">{children}</main>
    </div>
  );
}
