import { notFound } from "next/navigation";
import { AutoRefresh } from "@/components/ui";
import { LiveList } from "@/components/live-list";
import { fmtDateTime } from "@/lib/domain";
import { getState } from "@/lib/store";
import { sendMessage } from "../../../actions";

const AVATAR: Record<string, string> = { mina: "#c2410c", jordan: "#0f766e", priya: "#6d3fc0", sam: "#475569" };

export default async function Page({ params }: PageProps<"/smol/messages/[id]">) {
  const { id } = await params;
  const s = await getState();
  const ch = s.smol.channels.find((c) => c.id === id);
  if (!ch) notFound();
  const team = new Map(s.smol.team.map((t) => [t.id, t]));
  const msgs = s.smol.messages.filter((m) => m.channelId === id).sort((a, b) => a.at.localeCompare(b.at));
  const member = ch.memberId ? team.get(ch.memberId) : undefined;
  const typing = s.smol.pending.some((p) => p.channelId === id);
  return (
    <div className="flex h-screen flex-col">
      <AutoRefresh ms={2500} />
      <header className="border-b border-line px-8 py-4">
        <h1 className="text-[15px] font-semibold" id="channel-title">{ch.kind === "channel" ? `# ${ch.name}` : ch.name}</h1>
        {member ? <p className="text-[13px] text-muted">{member.role} · @{member.handle}</p> : null}
      </header>
      <div className="flex flex-1 flex-col overflow-y-auto bg-[#faf8fc] px-8 py-6">
        <LiveList
          id="message-list"
          className="flex flex-col gap-3"
          rows={msgs.map((m) => {
            const mine = m.author === "manager";
            const who = mine ? undefined : team.get(m.author);
            const name = mine ? "Steep Studio (you)" : who?.name ?? m.author;
            return {
              key: m.id,
              attrs: { "data-author": mine ? "manager" : who?.handle ?? m.author, id: `msg-${m.id}` },
              node: (
                <div className={`flex items-end gap-2.5 ${mine ? "flex-row-reverse" : ""}`}>
                  {mine ? null : (
                    <span aria-hidden="true" className="grid size-8 shrink-0 place-items-center rounded-full text-[12px] font-semibold text-white" style={{ background: AVATAR[who?.handle ?? ""] ?? AVATAR[who?.id ?? ""] ?? "#6d3fc0" }}>{name[0]}</span>
                  )}
                  <div className={`max-w-[70%] ${mine ? "items-end text-right" : ""} flex flex-col`}>
                    <div className="mb-1 px-1 text-[12px] text-muted"><span className="font-semibold text-ink">{name}</span> · {fmtDateTime(m.at)}</div>
                    <p className={`rounded-[18px] px-4 py-2.5 text-left text-sm leading-relaxed whitespace-pre-wrap ${mine ? "rounded-br-[6px] bg-[#6d3fc0] text-white" : "rounded-bl-[6px] border border-line bg-white"}`}>{m.text}</p>
                  </div>
                </div>
              ),
            };
          })}
        />
        {typing && member ? (
          <div className="slide-in mt-3 flex items-center gap-2.5 text-[13px] text-muted" id="typing-indicator">
            <span className="flex gap-1 rounded-[18px] rounded-bl-[6px] border border-line bg-white px-4 py-3 text-[#6d3fc0]" aria-hidden="true"><i className="typing-dot" /><i className="typing-dot" /><i className="typing-dot" /></span>
            {member.name} is typing…
          </div>
        ) : null}
      </div>
      <form action={sendMessage.bind(null, ch.id)} className="flex gap-2 border-t border-line px-8 py-4" id="composer">
        <label htmlFor="message-input" className="sr-only">Message {ch.kind === "channel" ? `#${ch.name}` : ch.name}</label>
        <textarea id="message-input" name="message" rows={2} required placeholder={`Message ${ch.kind === "channel" ? `#${ch.name}` : ch.name}`} className="input flex-1 resize-none" />
        <button type="submit" className="btn btn-primary self-end" id="send-message">Send</button>
      </form>
    </div>
  );
}
