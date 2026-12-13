"use client";

import { Checkbox, CheckboxIndicator } from "@ui-sdk/react/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@ui-sdk/react/select";
import { Tabs, TabsList, TabsPanel, TabsTab } from "@ui-sdk/react/tabs";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";

export { Tabs, TabsList, TabsPanel, TabsTab };

/** A labelled UI SDK Select that submits with its form under `name`. */
export function SelectField({
  id,
  name,
  label,
  items,
  defaultValue,
  required,
  placeholder = "Select…",
  hint,
}: {
  id: string;
  name: string;
  label: string;
  items: { value: string; label: string }[];
  defaultValue?: string;
  required?: boolean;
  placeholder?: string;
  hint?: string;
}) {
  return (
    <div className="field">
      <span className="label" id={`${id}-label`}>
        {label}
      </span>
      <Select name={name} defaultValue={defaultValue} required={required} placeholder={placeholder}>
        <SelectTrigger id={id} aria-labelledby={`${id}-label`} data-testid={id}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {items.map((it) => (
            <SelectItem key={it.value} value={it.value} data-value={it.value}>
              {it.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {hint ? <span className="hint">{hint}</span> : null}
    </div>
  );
}

/** A UI SDK checkbox with its label; submits `value` under `name` when checked. */
export function CheckboxField({
  id,
  name,
  value,
  label,
  defaultChecked,
}: {
  id: string;
  name: string;
  value: string;
  label: string;
  defaultChecked?: boolean;
}) {
  return (
    <label htmlFor={id} className="flex cursor-pointer items-center gap-2.5 text-sm">
      <Checkbox id={id} name={name} value={value} defaultChecked={defaultChecked} data-testid={id}>
        <CheckboxIndicator aria-hidden="true">
          <svg viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="white" strokeWidth="2.2">
            <path d="M3.5 8.5l3 3 6-7" />
          </svg>
        </CheckboxIndicator>
      </Checkbox>
      <span>{label}</span>
    </label>
  );
}

/** Re-fetches server data on an interval (chat replies, etc). */
export function AutoRefresh({ ms = 3000 }: { ms?: number }) {
  const router = useRouter();
  useEffect(() => {
    const t = setInterval(() => router.refresh(), ms);
    return () => clearInterval(t);
  }, [router, ms]);
  return null;
}

/** Table rows that navigate on click, while keeping a real link in the first cell for automation. */
export function RowLink({ href, children, id }: { href: string; children: React.ReactNode; id?: string }) {
  const router = useRouter();
  return (
    <tr data-href={href} id={id} className="cursor-pointer" onClick={(e) => {
      if ((e.target as HTMLElement).closest("a,button,input,label")) return;
      router.push(href);
    }}>
      {children}
    </tr>
  );
}

/** Section nav; marks the current page with aria-current for automation and styling. */
export function AppNav({ items, orientation = "vertical" }: { items: { href: string; label: string; id: string; exact?: boolean }[]; orientation?: "vertical" | "horizontal" }) {
  const path = usePathname();
  return (
    <nav aria-label="Main" className={orientation === "vertical" ? "flex flex-col gap-0.5" : "flex items-center gap-1"}>
      {items.map((it) => {
        const active = it.exact ? path === it.href : path === it.href || path.startsWith(it.href + "/");
        return (
          <Link
            key={it.href}
            href={it.href}
            id={it.id}
            aria-current={active ? "page" : undefined}
            className={
              orientation === "vertical"
                ? `flex h-8 items-center rounded-md px-2.5 text-sm ${active ? "bg-black/[0.06] font-medium text-ink" : "text-muted hover:text-ink"}`
                : `flex h-14 items-center border-b-[3px] px-3 text-sm -mb-[3px] ${active ? "border-[#ff8a4c] font-semibold text-white" : "border-transparent text-white/75 hover:text-white"}`
            }
          >
            {it.label}
          </Link>
        );
      })}
    </nav>
  );
}
