import Link from "next/link";
import { Field, Notice, PageHeader } from "@/components/common";
import { CheckboxField, SelectField } from "@/components/ui";
import { getState } from "@/lib/store";
import { ADD_ONS, PACKAGES } from "@/lib/types";
import { createBooking } from "../../../actions";

export const metadata = { title: "New booking" };

const LABELS: Record<string, string> = { client: "Client", date: "Event date", startTime: "Start time", address: "Address", headcount: "Guests", package: "Package" };

export default async function Page({ searchParams }: PageProps<"/hojicha/bookings/new">) {
  const sp = await searchParams;
  const s = await getState();
  const msg = sp.from ? s.inbox.find((m) => m.id === sp.from) : undefined;
  const errors = String(sp.error ?? "").split(",").filter(Boolean);
  return (
    <>
      <div className="mb-4 text-[13px]"><Link href="/hojicha/bookings" className="text-muted hover:text-ink">Bookings</Link></div>
      <PageHeader title="New booking" sub={msg ? <>From email: “{msg.subject}”</> : undefined} />
      <form action={createBooking} id="new-booking-form" className="card max-w-3xl">
        {msg ? <input type="hidden" name="fromMessage" value={msg.id} /> : null}
        <div className="flex flex-col gap-6 p-6">
          {errors.length ? <Notice kind="error" id="form-error">Fill in: {errors.map((e) => LABELS[e] ?? e).join(", ")}.</Notice> : null}
          <fieldset className="grid grid-cols-2 gap-4">
            <legend className="mb-3 text-[13px] font-semibold text-muted">Client</legend>
            <Field id="client" label="Client or company" required />
            <Field id="contactName" label="Contact name" defaultValue={msg?.fromName} />
            <Field id="contactEmail" label="Contact email" type="email" defaultValue={msg?.from} />
          </fieldset>
          <fieldset className="grid grid-cols-3 gap-4 border-t border-line pt-5">
            <legend className="mb-3 pt-5 text-[13px] font-semibold text-muted">Event</legend>
            <Field id="date" label="Event date" type="date" required />
            <Field id="startTime" label="Start time" type="time" required />
            <Field id="endTime" label="End time" type="time" />
            <div className="col-span-3">
              <Field id="address" label="Address" required placeholder="Street, city" />
            </div>
            <Field id="headcount" label="Guests" type="number" min={1} required />
            <div className="col-span-2">
              <SelectField id="package" name="package" label="Package" required defaultValue="classic" items={PACKAGES.map((p) => ({ value: p.value, label: `${p.label} · $${p.perGuest}/guest` }))} />
            </div>
          </fieldset>
          <fieldset className="flex flex-col gap-3 border-t border-line pt-5">
            <legend className="mb-3 pt-5 text-[13px] font-semibold text-muted">Add-ons</legend>
            {ADD_ONS.map((a) => (
              <CheckboxField key={a.value} id={`addon-${a.value}`} name="addOns" value={a.value} label={a.label} />
            ))}
          </fieldset>
          <div className="field border-t border-line pt-5">
            <label htmlFor="notes" className="label">Notes</label>
            <textarea id="notes" name="notes" rows={3} className="input" />
          </div>
        </div>
        <div className="flex justify-end gap-2 border-t border-line px-6 py-4">
          <Link href="/hojicha/bookings" className="btn">Cancel</Link>
          <button type="submit" className="btn btn-primary" id="create-booking">Create booking</button>
        </div>
      </form>
    </>
  );
}
