import { TraceMark } from "@/components/marks";
import { AppNav } from "@/components/ui";
import { requireSignIn, ACCOUNTS } from "@/lib/auth";
import { logoutAction } from "@/lib/auth-actions";
import { getState } from "@/lib/store";

export const dynamic = "force-dynamic";
export const metadata = { title: { default: "Trace HQ", template: "%s · Trace HQ" } };

export default async function TraceLayout({ children }: LayoutProps<"/trace">) {
  await requireSignIn("trace");
  const s = await getState();
  const unread = s.inbox.filter((m) => !m.read).length;
  const logout = logoutAction.bind(null, "trace");
  return (
    <div data-brand="trace" className="flex min-h-screen">
      <aside className="no-print sticky top-0 flex h-screen w-56 shrink-0 flex-col border-r border-line bg-surface px-3 py-4">
        <div className="mb-6 flex items-center gap-2.5 px-1.5">
          <TraceMark />
          <span className="leading-tight"><span className="block text-[14px] font-semibold tracking-tight">Trace HQ</span><span className="block text-[12px] text-muted">Steep Studio</span></span>
        </div>
        <AppNav
          items={[
            { href: "/trace/activity", label: "Overview", id: "nav-activity", icon: "activity", live: true },
            { href: "/trace/inbox", label: "Inbox", id: "nav-inbox", icon: "inbox", badge: unread || undefined },
            { href: "/trace/bookings", label: "Bookings", id: "nav-bookings", icon: "bookings" },
            { href: "/trace/inventory", label: "Inventory", id: "nav-inventory", icon: "inventory" },
            { href: "/trace/payments", label: "Payments", id: "nav-payments", icon: "payments" },
            { href: "/trace/rules", label: "Spending rules", id: "nav-rules", icon: "rules" },
          ]}
        />
        <div className="mt-auto border-t border-line px-1.5 pt-3 text-[13px]">
          <div className="text-muted">{ACCOUNTS.trace.email}</div>
          <form action={logout}>
            <button type="submit" id="sign-out" className="mt-1 text-muted hover:text-ink">Sign out</button>
          </form>
        </div>
      </aside>
      <main className="min-w-0 flex-1 bg-canvas px-10 py-8">
        <div className="mx-auto max-w-[1080px]">{children}</div>
      </main>
    </div>
  );
}
