import { ShiftboardMark } from "@/components/marks";
import { AppNav } from "@/components/ui";
import { requireSignIn } from "@/lib/auth";
import { logoutAction } from "@/lib/auth-actions";
import { getState } from "@/lib/store";

export const dynamic = "force-dynamic";
export const metadata = { title: { default: "Shiftboard", template: "%s · Shiftboard" } };

export default async function Layout({ children }: LayoutProps<"/shiftboard">) {
  await requireSignIn("shiftboard");
  const s = await getState();
  const channels = s.shiftboard.channels.filter((c) => c.kind === "channel");
  const dms = s.shiftboard.channels.filter((c) => c.kind === "dm");
  return (
    <div data-brand="shiftboard" className="flex min-h-screen">
      <aside className="sticky top-0 flex h-screen w-60 shrink-0 flex-col bg-[#2a1d3d] px-3 py-4 text-white">
        <div className="mb-6 flex items-center gap-2.5 px-1.5">
          <ShiftboardMark />
          <div>
            <div className="text-[15px] font-semibold leading-tight tracking-tight">Shiftboard</div>
            <div className="text-[12px] text-white/60">Steep Studio</div>
          </div>
        </div>
        <div className="sb-nav">
          <AppNav items={[{ href: "/shiftboard/team", label: "Team", id: "nav-team" }, { href: "/shiftboard/shifts", label: "Shifts", id: "nav-shifts" }]} />
        </div>
        <div className="mt-6 px-2.5 text-[12px] font-medium text-white/50">Channels</div>
        <div className="sb-nav mt-1">
          <AppNav items={channels.map((c) => ({ href: `/shiftboard/messages/${c.id}`, label: `# ${c.name}`, id: `channel-${c.name}` }))} />
        </div>
        <div className="mt-6 px-2.5 text-[12px] font-medium text-white/50">Direct messages</div>
        <div className="sb-nav mt-1">
          <AppNav items={dms.map((c) => ({ href: `/shiftboard/messages/${c.id}`, label: c.name, id: `dm-${c.memberId?.replace("b_", "")}` }))} />
        </div>
        <form action={logoutAction.bind(null, "shiftboard")} className="mt-auto px-2.5 text-[13px] text-white/60">
          <div>manager@steepstudio.test</div>
          <button type="submit" id="sign-out" className="mt-1 hover:text-white">Sign out</button>
        </form>
      </aside>
      <main className="min-w-0 flex-1 bg-white">{children}</main>
    </div>
  );
}
