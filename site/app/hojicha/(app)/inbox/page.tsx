import Link from "next/link";
import { Empty, PageHeader } from "@/components/common";
import { RowLink } from "@/components/ui";
import { fmtDateTime } from "@/lib/domain";
import { getState } from "@/lib/store";

export const metadata = { title: "Inbox" };

export default async function Page() {
  const s = await getState();
  const msgs = [...s.inbox].sort((a, b) => b.receivedAt.localeCompare(a.receivedAt));
  return (
    <>
      <PageHeader title="Inbox" sub="events@steepstudio.test" />
      <div className="card">
        {msgs.length === 0 ? (
          <Empty>No messages yet. Client emails sent to events@steepstudio.test land here.</Empty>
        ) : (
          <table className="table" id="inbox-table">
            <thead>
              <tr><th className="w-56">From</th><th>Subject</th><th className="w-32">Booking</th><th className="w-36">Received</th></tr>
            </thead>
            <tbody>
              {msgs.map((m) => (
                <RowLink key={m.id} href={`/hojicha/inbox/${m.id}`} id={`message-${m.id}`}>
                  <td className={m.read ? "" : "font-semibold"}>
                    <Link href={`/hojicha/inbox/${m.id}`} className="hover:underline">{m.fromName}</Link>
                    <div className="text-[12px] font-normal text-muted">{m.from}</div>
                  </td>
                  <td className={m.read ? "" : "font-semibold"}>
                    {!m.read ? <span className="sr-only">Unread: </span> : null}
                    {m.subject}
                  </td>
                  <td>{m.bookingId ? <Link className="link" href={`/hojicha/bookings/${m.bookingId}`}>{m.bookingId}</Link> : <span className="text-muted">None</span>}</td>
                  <td className="text-muted">{fmtDateTime(m.receivedAt)}</td>
                </RowLink>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}
