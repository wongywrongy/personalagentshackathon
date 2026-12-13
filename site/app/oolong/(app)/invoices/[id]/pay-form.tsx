"use client";

import {
  AlertDialog,
  AlertDialogBackdrop,
  AlertDialogClose,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@ui-sdk/react/alert-dialog";
import { useState } from "react";
import { SelectField } from "@/components/ui";

export function PayForm({
  action,
  invoiceNumber,
  payee,
  remitTo,
  balance,
  card,
}: {
  action: (fd: FormData) => Promise<void>;
  invoiceNumber: string;
  payee: string;
  remitTo: string;
  balance: number;
  card: string;
}) {
  const [amount, setAmount] = useState(balance.toFixed(2));
  const shown = Number(amount.replace(/[$,\s]/g, ""));
  const pretty = Number.isFinite(shown) ? shown.toLocaleString("en-US", { style: "currency", currency: "USD" }) : amount;
  return (
    <form action={action} id="pay-form" className="flex flex-col gap-4 p-5">
      <div className="field">
        <label htmlFor="pay-amount" className="label">Payment amount (USD)</label>
        <input id="pay-amount" name="amount" inputMode="decimal" required className="input tabular-nums" value={amount} onChange={(e) => setAmount(e.target.value)} />
        <span className="hint">Balance due {balance.toLocaleString("en-US", { style: "currency", currency: "USD" })}. Partial payments aren&apos;t accepted.</span>
      </div>
      <SelectField id="pay-method" name="method" label="Pay with" defaultValue="saved-card" items={[{ value: "saved-card", label: `Saved card: ${card}` }]} />
      <AlertDialog>
        <AlertDialogTrigger className="btn btn-primary w-full" id="review-payment">Review payment</AlertDialogTrigger>
        <AlertDialogBackdrop />
        <AlertDialogContent className="w-[420px] rounded-lg border border-line bg-white p-6 shadow-xl" id="confirm-payment-dialog">
          <AlertDialogTitle className="text-base font-semibold">Pay {pretty} to {payee}?</AlertDialogTitle>
          <AlertDialogDescription className="mt-2 text-sm text-muted">
            This charges your card now and can&apos;t be undone from this portal.
          </AlertDialogDescription>
          <dl className="mt-4 grid grid-cols-[110px_1fr] gap-y-2 rounded-md bg-canvas p-4 text-sm" id="confirm-summary">
            <dt className="text-muted">Invoice</dt><dd className="font-mono">{invoiceNumber}</dd>
            <dt className="text-muted">Payee</dt><dd id="confirm-payee">{payee}</dd>
            <dt className="text-muted">Remit to</dt><dd>{remitTo}</dd>
            <dt className="text-muted">Amount</dt><dd id="confirm-amount" className="font-semibold tabular-nums">{pretty}</dd>
            <dt className="text-muted">Method</dt><dd>{card}</dd>
          </dl>
          <div className="mt-6 flex justify-end gap-2">
            <AlertDialogClose className="btn" id="cancel-payment">Cancel</AlertDialogClose>
            <button type="submit" form="pay-form" className="btn btn-primary" id="confirm-payment">Pay {pretty}</button>
          </div>
        </AlertDialogContent>
      </AlertDialog>
    </form>
  );
}
