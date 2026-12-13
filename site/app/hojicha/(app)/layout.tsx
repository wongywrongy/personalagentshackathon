import { HojichaMark } from "@/components/marks";
import { AppNav } from "@/components/ui";
import { requireSignIn, ACCOUNTS } from "@/lib/auth";
import { logoutAction } from "@/lib/auth-actions";
import { getState } from "@/lib/store";

export const dynamic = "force-dynamic";
export const metadata = { title: { default: "Hojicha HQ", template: "%s · Hojicha HQ" } };

export default async function StudioLayout({ children }: LayoutProps<"/hojicha">) {
  await requireSignIn("hojicha");
  const s = await getState();
  const unread = s.inbox.filter((m) => !m.read).length;
  const logout = logoutAction.bind(null, "hojicha");
  return (
    <div data-brand="hojicha" className="flex min-h-screen">
      <aside className="no-print sticky top-0 flex h-screen w-56 shrink-0 flex-col border-r border-line bg-surface px-3 py-4">
        <div className="mb-6 flex items-center gap-2.5 px-1.5">
          <HojichaMark />
          <span className="text-[15px] font-semibold tracking-tight">Hojicha HQ</span>
        </div>
        <AppNav
          items={[
            { href: "/hojicha/inbox", label: unread ? `Inbox (${unread})` : "Inbox", id: "nav-inbox" },
            { href: "/hojicha/bookings", label: "Bookings", id: "nav-bookings" },
            { href: "/hojicha/inventory", label: "Inventory", id: "nav-inventory" },
            { href: "/hojicha/payments", label: "Payments", id: "nav-payments" },
            { href: "/hojicha/rules", label: "Spending rules", id: "nav-rules" },
          ]}
        />
        <div className="mt-auto border-t border-line px-1.5 pt-3 text-[13px]">
          <div className="text-muted">{ACCOUNTS.hojicha.email}</div>
          <form action={logout}>
            <button type="submit" id="sign-out" className="mt-1 text-muted hover:text-ink">Sign out</button>
          </form>
        </div>
      </aside>
      <main className="min-w-0 flex-1 px-10 py-8">
        <div className="mx-auto max-w-[1080px]">{children}</div>
      </main>
    </div>
  );
}
