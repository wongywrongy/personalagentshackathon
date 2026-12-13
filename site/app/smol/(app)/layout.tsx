import { SmolMark } from "@/components/marks";
import { AppNav } from "@/components/ui";
import { requireSignIn } from "@/lib/auth";
import { logoutAction } from "@/lib/auth-actions";
import { getState } from "@/lib/store";

export const dynamic = "force-dynamic";
export const metadata = { title: { default: "Smol Teams", template: "%s · Smol Teams" } };

export default async function Layout({ children }: LayoutProps<"/smol">) {
  await requireSignIn("smol");
  const s = await getState();
  const channels = s.smol.channels.filter((c) => c.kind === "channel");
  const dms = s.smol.channels.filter((c) => c.kind === "dm");
  const open = s.smol.shifts.filter((x) => x.status !== "Filled").length;
  return (
    <div data-brand="smol" className="flex min-h-screen">
      <aside className="sticky top-0 flex h-screen w-60 shrink-0 flex-col bg-[#24163a] px-3 py-5 text-white">
        <div className="mb-6 flex items-center gap-2.5 px-1.5">
          <SmolMark />
          <div>
            <div className="text-[16px] font-bold leading-tight tracking-tight">smol teams</div>
            <div className="text-[12px] text-white/60">Steep Studio</div>
          </div>
        </div>
        <div className="sb-nav">
          <AppNav items={[{ href: "/smol/team", label: "Team", id: "nav-team", icon: "team" }, { href: "/smol/shifts", label: "Shifts", id: "nav-shifts", icon: "shifts", badge: open || undefined }]} />
        </div>
        <div className="mt-6 px-2.5 text-[12px] font-medium text-white/50">Channels</div>
        <div className="sb-nav mt-1">
          <AppNav items={channels.map((c) => ({ href: `/smol/messages/${c.id}`, label: `# ${c.name}`, id: `channel-${c.name}` }))} />
        </div>
        <div className="mt-6 px-2.5 text-[12px] font-medium text-white/50">Direct messages</div>
        <div className="sb-nav mt-1">
          <AppNav items={dms.map((c) => ({ href: `/smol/messages/${c.id}`, label: c.name, id: `dm-${c.memberId?.replace("b_", "")}` }))} />
        </div>
        <form action={logoutAction.bind(null, "smol")} className="mt-auto px-2.5 text-[13px] text-white/60">
          <div>manager@steepstudio.test</div>
          <button type="submit" id="sign-out" className="mt-1 hover:text-white">Sign out</button>
        </form>
      </aside>
      <main className="min-w-0 flex-1 bg-white">{children}</main>
    </div>
  );
}
