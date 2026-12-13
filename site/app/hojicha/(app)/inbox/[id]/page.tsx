import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/common";
import { fmtDateTime } from "@/lib/domain";
import { getState } from "@/lib/store";
import { markRead } from "../../../actions";

export default async function Page({ params }: PageProps<"/hojicha/inbox/[id]">) {
  const { id } = await params;
  const s = await getState();
  const m = s.inbox.find((x) => x.id === id);
  if (!m) notFound();
  if (!m.read) await markRead(id);
  return (
    <>
      <div className="mb-4 text-[13px]"><Link href="/hojicha/inbox" className="text-muted hover:text-ink">Inbox</Link></div>
      <PageHeader
        title={m.subject}
        sub={<>{m.fromName} &lt;<span id="message-from">{m.from}</span>&gt; · {fmtDateTime(m.receivedAt)}</>}
        actions={
          m.bookingId ? (
            <Link className="btn" href={`/hojicha/bookings/${m.bookingId}`} id="open-booking">Open {m.bookingId}</Link>
          ) : (
            <Link className="btn btn-primary" href={`/hojicha/bookings/new?from=${m.id}`} id="create-booking-from-email">Create booking</Link>
          )
        }
      />
      <article className="card px-6 py-5">
        <pre id="message-body" className="font-sans text-sm leading-relaxed whitespace-pre-wrap">{m.body}</pre>
      </article>
    </>
  );
}
