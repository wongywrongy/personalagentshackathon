import Link from "next/link";
import { PrimitiveMark } from "@/components/marks";
import { AppNav } from "@/components/ui";
import { ACCOUNTS, requireSignIn } from "@/lib/auth";
import { logoutAction } from "@/lib/auth-actions";
import { getState } from "@/lib/store";

export const dynamic = "force-dynamic";
export const metadata = { title: { default: "Primitive Wholesale Inc.", template: "%s · Primitive Wholesale Inc." } };

export default async function Layout({ children }: LayoutProps<"/primitive">) {
  await requireSignIn("primitive");
  const s = await getState();
  const cartCount = s.primitive.cart.reduce((t, l) => t + l.qty, 0);
  return (
    <div data-brand="primitive" className="min-h-screen">
      <div className="bg-[#0a1520] text-[12px] text-white/60">
        <div className="mx-auto flex h-8 max-w-[1120px] items-center gap-6 px-6">
          <span>Trade account 88-1042 · Net 14 terms</span>
          <span className="ml-auto">Order desk (415) 555-0190 · Mon to Sat, 6 am to 4 pm</span>
        </div>
      </div>
      <header className="border-b-[3px] border-[#d9480f] bg-[#13283b]">
        <div className="mx-auto flex max-w-[1120px] items-center gap-8 px-6">
          <Link href="/primitive/catalog" className="flex items-center gap-2.5 text-white">
            <PrimitiveMark />
            <span className="leading-tight"><span className="block text-[15px] font-semibold">Primitive Wholesale</span><span className="block text-[11px] uppercase tracking-[0.08em] text-white/55">Café and tea supply</span></span>
          </Link>
          <AppNav
            orientation="horizontal"
            items={[
              { href: "/primitive/catalog", label: "Catalog", id: "nav-catalog", icon: "catalog" },
              { href: "/primitive/cart", label: `Cart (${cartCount})`, id: "nav-cart", icon: "cart" },
              { href: "/primitive/orders", label: "Orders", id: "nav-orders", icon: "orders" },
              { href: "/primitive/invoices", label: "Invoices", id: "nav-invoices", icon: "invoices" },
            ]}
          />
          <div className="ml-auto flex items-center gap-4 text-[13px] text-white/70">
            <span>{ACCOUNTS.primitive.name}</span>
            <form action={logoutAction.bind(null, "primitive")}><button type="submit" id="sign-out" className="hover:text-white">Sign out</button></form>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-[1120px] px-6 py-8">{children}</main>
    </div>
  );
}
