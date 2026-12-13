import { notFound } from "next/navigation";
import { AutoRefresh } from "@/components/ui";
import { fmtDateTime } from "@/lib/domain";
import { getState } from "@/lib/store";
import { sendMessage } from "../../../actions";

export default async function Page({ params }: PageProps<"/shiftboard/messages/[id]">) {
  const { id } = await params;
  const s = await getState();
  const ch = s.shiftboard.channels.find((c) => c.id === id);
  if (!ch) notFound();
  const team = new Map(s.shiftboard.team.map((t) => [t.id, t]));
  const msgs = s.shiftboard.messages.filter((m) => m.channelId === id).sort((a, b) => a.at.localeCompare(b.at));
  const member = ch.memberId ? team.get(ch.memberId) : undefined;
  const typing = s.shiftboard.pending.some((p) => p.channelId === id);
  return (
    <div className="flex h-screen flex-col">
      <AutoRefresh ms={2500} />
      <header className="border-b border-line px-8 py-4">
        <h1 className="text-[15px] font-semibold" id="channel-title">{ch.kind === "channel" ? `# ${ch.name}` : ch.name}</h1>
        {member ? <p className="text-[13px] text-muted">{member.role} · @{member.handle}</p> : null}
      </header>
      <ol className="flex flex-1 flex-col gap-4 overflow-y-auto px-8 py-6" id="message-list" aria-live="polite">
        {msgs.map((m) => {
          const name = m.author === "manager" ? "Steep Studio (you)" : team.get(m.author)?.name ?? m.author;
          return (
            <li key={m.id} className="flex gap-3" data-author={m.author === "manager" ? "manager" : team.get(m.author)?.handle} id={`msg-${m.id}`}>
              <span aria-hidden="true" className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-md bg-canvas text-[12px] font-semibold text-muted">{name[0]}</span>
              <div>
                <div className="text-[13px]"><span className="font-semibold">{name}</span> <span className="ml-1 text-muted">{fmtDateTime(m.at)}</span></div>
                <p className="mt-0.5 text-sm leading-relaxed whitespace-pre-wrap">{m.text}</p>
              </div>
            </li>
          );
        })}
        {typing && member ? <li className="text-[13px] text-muted" id="typing-indicator">{member.name} is typing…</li> : null}
      </ol>
      <form action={sendMessage.bind(null, ch.id)} className="flex gap-2 border-t border-line px-8 py-4" id="composer">
        <label htmlFor="message-input" className="sr-only">Message {ch.kind === "channel" ? `#${ch.name}` : ch.name}</label>
        <textarea id="message-input" name="message" rows={2} required placeholder={`Message ${ch.kind === "channel" ? `#${ch.name}` : ch.name}`} className="input flex-1 resize-none" />
        <button type="submit" className="btn btn-primary self-end" id="send-message">Send</button>
      </form>
    </div>
  );
}
