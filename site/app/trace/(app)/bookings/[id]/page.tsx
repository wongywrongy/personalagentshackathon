import Link from "next/link";
import { notFound } from "next/navigation";
import { Empty, Notice, PageHeader, Status } from "@/components/common";
import { CheckboxField, SelectField, Tabs, TabsList, TabsPanel, TabsTab } from "@/components/ui";
import { bookingTotal, driveMinutes, fmtDate, fmtDateTime, fmtTime, money, packageLabel, STUDIO_ADDRESS, crewOf, fillLabel } from "@/lib/domain";
import { getState } from "@/lib/store";
import { ADD_ONS, BOOKING_STATUSES } from "@/lib/types";
import { addItineraryRow, removeItineraryRow, saveChecklist, saveNotes, updateStatus } from "../../../actions";

const TABS = ["overview", "itinerary", "checklist", "staffing", "activity"] as const;

export default async function Page({ params, searchParams }: PageProps<"/trace/bookings/[id]">) {
  const { id } = await params;
  const sp = await searchParams;
  const s = await getState();
  const b = s.bookings.find((x) => x.id === id);
  if (!b) notFound();
  const tab = TABS.includes(sp.tab as (typeof TABS)[number]) ? String(sp.tab) : "overview";
  const drive = driveMinutes(b.address);
  const shifts = s.smol.shifts.filter((x) => x.bookingRef === b.id);
  const team = new Map(s.smol.team.map((t) => [t.id, t]));
  const packed = b.checklist.filter((c) => c.done).length;

  return (
    <>
      <div className="mb-4 text-[13px]"><Link href="/trace/bookings" className="text-muted hover:text-ink">Bookings</Link></div>
      <PageHeader
        title={b.client}
        sub={<><span className="font-mono" id="booking-id">{b.id}</span> · {fmtDate(b.date)} · {b.headcount} guests</>}
        actions={<Status value={b.status} />}
      />
      {sp.created ? <div className="mb-4"><Notice kind="ok" id="booking-created">Booking {b.id} created.</Notice></div> : null}
      {sp.saved ? <div className="mb-4"><Notice kind="ok" id="saved-notice">Saved.</Notice></div> : null}

      <Tabs defaultValue={tab}>
        <TabsList aria-label="Booking sections" className="mb-6">
          <TabsTab value="overview" id="tab-overview">Overview</TabsTab>
          <TabsTab value="itinerary" id="tab-itinerary">Itinerary ({b.itinerary.length})</TabsTab>
          <TabsTab value="checklist" id="tab-checklist">Checklist ({packed}/{b.checklist.length})</TabsTab>
          <TabsTab value="staffing" id="tab-staffing">Staffing ({shifts.length})</TabsTab>
          <TabsTab value="activity" id="tab-activity">Activity</TabsTab>
        </TabsList>

        <TabsPanel value="overview">
          <div className="grid grid-cols-[1fr_320px] gap-6">
            <div className="card">
              <dl className="grid grid-cols-2 gap-x-6 gap-y-4 p-6 text-sm" id="booking-summary">
                <Item label="Contact">{b.contactName || "None"}<div className="text-muted">{b.contactEmail}</div></Item>
                <Item label="When">{fmtDate(b.date)}<div className="text-muted">{b.startTime ? `${fmtTime(b.startTime)}${b.endTime ? ` to ${fmtTime(b.endTime)}` : ""}` : "Time not set"}</div></Item>
                <Item label="Address" wide>{b.address}</Item>
                <Item label="Package">{packageLabel(b.package)}</Item>
                <Item label="Guests">{b.headcount}</Item>
                <Item label="Add-ons">{b.addOns.length ? b.addOns.map((a) => ADD_ONS.find((x) => x.value === a)?.label ?? a).join(", ") : "None"}</Item>
                <Item label="Quoted">{money(bookingTotal(b))}</Item>
              </dl>
              <form action={saveNotes.bind(null, b.id)} className="border-t border-line p-6" id="notes-form">
                <div className="field">
                  <label htmlFor="booking-notes" className="label">Notes</label>
                  <textarea id="booking-notes" name="notes" rows={3} defaultValue={b.notes} className="input" />
                </div>
                <button type="submit" className="btn btn-sm mt-3" id="save-notes">Save notes</button>
              </form>
            </div>
            <div className="flex flex-col gap-6">
              <form action={updateStatus.bind(null, b.id)} className="card h-fit p-5" id="status-form">
                <SelectField id="booking-status" name="status" label="Status" defaultValue={b.status} items={BOOKING_STATUSES.map((v) => ({ value: v, label: v }))} />
                <button type="submit" className="btn btn-primary mt-4 w-full" id="update-status">Update status</button>
              </form>
              <Progress
                steps={[
                  { label: "Inquiry logged", detail: fmtDateTime(b.createdAt), done: true },
                  { label: "Times confirmed", detail: b.startTime && b.endTime ? `${fmtTime(b.startTime)} to ${fmtTime(b.endTime)}` : "Waiting on client", done: Boolean(b.startTime && b.endTime) },
                  { label: "Itinerary planned", detail: b.itinerary.length ? `${b.itinerary.length} stops` : "Not started", done: b.itinerary.length > 0 },
                  { label: "Supplies packed", detail: `${packed} of ${b.checklist.length} items`, done: b.checklist.length > 0 && packed === b.checklist.length, partial: packed > 0 },
                  { label: "Barista booked", detail: shifts.some((x) => crewOf(x).length) ? `${shifts.flatMap((x) => crewOf(x)).map((id) => team.get(id)?.name ?? id).join(", ")} (${fillLabel(shifts[0])})` : shifts.length ? "Offer sent" : "No shift yet", done: shifts.some((x) => x.status === "Filled"), partial: shifts.length > 0 },
                ]}
              />
            </div>
          </div>
        </TabsPanel>

        <TabsPanel value="itinerary">
          <div className="grid grid-cols-[1fr_300px] gap-6">
            <div className="card">
              <div className="card-head">
                <span className="card-title">Event day timeline</span>
                <Link href={`/trace/print/${b.id}`} target="_blank" className="btn btn-sm" id="generate-pdf">Generate PDF</Link>
              </div>
              {b.itinerary.length === 0 ? (
                <Empty>No rows yet. Add load-in, drive, setup, service and pack-down below.</Empty>
              ) : (
                <table className="table" id="itinerary-table">
                  <thead><tr><th className="w-24">Time</th><th>Activity</th><th className="num w-28">Duration</th><th>Notes</th><th className="w-20" /></tr></thead>
                  <tbody>
                    {b.itinerary.map((r) => (
                      <tr key={r.id} id={`itinerary-${r.id}`}>
                        <td className="tabular-nums">{fmtTime(r.time)}</td>
                        <td className="font-medium">{r.activity}</td>
                        <td className="num">{r.durationMin ? `${r.durationMin} min` : ""}</td>
                        <td className="text-muted">{r.notes}</td>
                        <td className="text-right">
                          <form action={removeItineraryRow.bind(null, b.id, r.id)}>
                            <button type="submit" className="text-[13px] text-muted hover:text-ink" aria-label={`Remove ${r.activity}`}>Remove</button>
                          </form>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
              <form action={addItineraryRow.bind(null, b.id)} className="grid grid-cols-[110px_1fr_110px_1fr_auto] items-end gap-3 border-t border-line p-4" id="itinerary-form">
                <div className="field"><label htmlFor="row-time" className="label">Time</label><input id="row-time" name="time" type="time" required className="input" /></div>
                <div className="field"><label htmlFor="row-activity" className="label">Activity</label><input id="row-activity" name="activity" required className="input" placeholder="Load van" /></div>
                <div className="field"><label htmlFor="row-duration" className="label">Minutes</label><input id="row-duration" name="durationMin" type="number" min={0} className="input" /></div>
                <div className="field"><label htmlFor="row-notes" className="label">Notes</label><input id="row-notes" name="notes" className="input" /></div>
                <button type="submit" className="btn" id="add-row">Add row</button>
              </form>
            </div>
            <aside className="card h-fit p-5" id="drive-time" aria-label="Drive time">
              <div className="text-[13px] font-semibold">Drive time</div>
              <div className="mt-3 text-sm text-muted">From kitchen</div>
              <div className="text-sm">{STUDIO_ADDRESS}</div>
              <div className="mt-3 text-sm text-muted">To venue</div>
              <div className="text-sm">{b.address}</div>
              <div className="mt-4 border-t border-line pt-4">
                <span className="text-2xl font-semibold tabular-nums" id="drive-minutes">{drive ?? "–"}</span>
                <span className="ml-1 text-sm text-muted">min, Saturday traffic</span>
              </div>
            </aside>
          </div>
        </TabsPanel>

        <TabsPanel value="checklist">
          <form action={saveChecklist.bind(null, b.id)} className="card max-w-2xl" id="checklist-form">
            <div className="card-head">
              <span className="card-title">Equipment checklist</span>
              <span className="text-[13px] text-muted" id="checklist-progress">{packed} of {b.checklist.length} packed</span>
            </div>
            <div className="flex flex-col gap-3 p-5">
              {b.checklist.map((c) => (
                <CheckboxField key={c.id} id={`check-${c.id}`} name="done" value={c.id} label={c.label} defaultChecked={c.done} />
              ))}
            </div>
            <div className="flex items-end gap-3 border-t border-line p-5">
              <div className="field flex-1"><label htmlFor="new-item" className="label">Add item</label><input id="new-item" name="newItem" className="input" placeholder="Extension cord" /></div>
              <button type="submit" className="btn btn-primary" id="save-checklist">Save checklist</button>
            </div>
          </form>
        </TabsPanel>

        <TabsPanel value="staffing">
          <div className="card">
            <div className="card-head">
              <span className="card-title">Shifts for this booking</span>
              <a href="/smol/shifts" className="btn btn-sm" id="open-smol">Open Smol Teams</a>
            </div>
            {shifts.length === 0 ? (
              <Empty>No shifts posted. Post one in Smol Teams with booking reference {b.id}.</Empty>
            ) : (
              <table className="table" id="staffing-table">
                <thead><tr><th>Role</th><th>Time</th><th>Barista</th><th className="num">Pay</th><th>Status</th></tr></thead>
                <tbody>
                  {shifts.map((x) => (
                    <tr key={x.id} id={`shift-${x.id}`}>
                      <td>{x.role}</td>
                      <td>{fmtDate(x.date)}, {fmtTime(x.start)} to {fmtTime(x.end)}</td>
                      <td>{crewOf(x).length ? crewOf(x).map((id) => team.get(id)?.name ?? id).join(", ") : <span className="text-muted">Unassigned</span>} <span className="text-[12px] text-muted">{fillLabel(x)}</span></td>
                      <td className="num">{money(x.pay)}</td>
                      <td><Status value={x.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </TabsPanel>

        <TabsPanel value="activity">
          <div className="card max-w-2xl">
            <ol className="divide-y divide-line" id="activity-log">
              {b.activity.map((a, i) => (
                <li key={i} className="flex gap-6 px-5 py-3 text-sm">
                  <span className="w-28 shrink-0 text-muted">{fmtDateTime(a.at)}</span>
                  <span>{a.text}</span>
                </li>
              ))}
            </ol>
          </div>
        </TabsPanel>
      </Tabs>
    </>
  );
}

function Item({ label, children, wide }: { label: string; children: React.ReactNode; wide?: boolean }) {
  return (
    <div className={wide ? "col-span-2" : ""}>
      <dt className="text-[12px] text-muted">{label}</dt>
      <dd className="mt-0.5">{children}</dd>
    </div>
  );
}

function Progress({ steps }: { steps: { label: string; detail: string; done: boolean; partial?: boolean }[] }) {
  const done = steps.filter((x) => x.done).length;
  return (
    <section className="card p-5" id="booking-progress" aria-label="Booking progress" data-done={done} data-total={steps.length}>
      <div className="mb-4 flex items-baseline justify-between">
        <h2 className="text-sm font-semibold">Progress</h2>
        <span className="text-[13px] text-muted tabular">{done} of {steps.length}</span>
      </div>
      <ol className="relative flex flex-col gap-4">
        <span aria-hidden="true" className="absolute top-2 bottom-2 left-[7px] w-px bg-line" />
        {steps.map((x) => (
          <li key={x.label} className="relative flex gap-3" data-done={x.done}>
            <span aria-hidden="true" className={`relative z-10 mt-0.5 grid size-[15px] shrink-0 place-items-center rounded-full border ${x.done ? "border-accent bg-accent" : x.partial ? "border-accent bg-surface" : "border-line bg-surface"}`}>
              {x.done ? <svg viewBox="0 0 12 12" className="size-2.5"><path d="M2.5 6.2l2.2 2.2 4.8-4.8" fill="none" stroke="white" strokeWidth="1.8" strokeLinecap="round" /></svg> : x.partial ? <span className="size-1.5 rounded-full bg-accent" /> : null}
            </span>
            <div className="min-w-0">
              <div className={`text-sm ${x.done ? "font-medium" : "text-muted"}`}>{x.label}</div>
              <div className="truncate text-[12px] text-muted">{x.detail}</div>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
