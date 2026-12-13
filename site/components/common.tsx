const STATUS_COLORS: Record<string, string> = {
  Inquiry: "#a07a1f",
  Confirmed: "#2b6cb0",
  Staffed: "#2f7a45",
  Done: "#8a8883",
  Cancelled: "#a4302a",
  Open: "#a07a1f",
  Paid: "#2f7a45",
  Offered: "#2b6cb0",
  Filled: "#2f7a45",
};

/** Status as text with a small dot. Deliberately not a pill. */
export function Status({ value }: { value: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-[13px]" data-status={value}>
      <span className="size-1.5 rounded-full" style={{ background: STATUS_COLORS[value] ?? "#8a8883" }} />
      {value}
    </span>
  );
}

export function PageHeader({ title, sub, actions }: { title: string; sub?: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <div className="mb-6 flex items-end justify-between gap-6">
      <div>
        <h1 className="page-title">{title}</h1>
        {sub ? <p className="page-sub">{sub}</p> : null}
      </div>
      {actions ? <div className="flex items-center gap-2">{actions}</div> : null}
    </div>
  );
}

export function Field({
  id,
  label,
  hint,
  ...input
}: { id: string; label: string; hint?: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div className="field">
      <label htmlFor={id} className="label">
        {label}
      </label>
      <input id={id} name={input.name ?? id} className="input" {...input} />
      {hint ? <span className="hint">{hint}</span> : null}
    </div>
  );
}

export function Notice({ kind, children, id }: { kind: "error" | "ok"; children: React.ReactNode; id?: string }) {
  return (
    <div role={kind === "error" ? "alert" : "status"} id={id} className={`alert ${kind === "error" ? "alert-error" : "alert-ok"}`}>
      {children}
    </div>
  );
}

export function Empty({ children }: { children: React.ReactNode }) {
  return <div className="px-5 py-10 text-center text-sm text-muted">{children}</div>;
}

