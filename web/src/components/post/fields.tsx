"use client";

import type { ReactNode } from "react";
import { Icon } from "@/components/icon";

/**
 * One labelled field. `group` is for button groups (segmented, stepper) that carry their own
 * aria-label, so the visible text is not a <label> pointing at nothing. Errors are announced once,
 * by the summary in the action bar; each field links to its own message with aria-describedby.
 */
export function Field({ id, label, error, hint, group, children }: { id: string; label: string; error?: string; hint?: string; group?: boolean; children: ReactNode }) {
  return (
    <div className="mb-3.5" id={`field-${id}`}>
      {group ? (
        <span className="mb-1.5 block text-[13px] font-semibold text-ink">{label}</span>
      ) : (
        <label htmlFor={id} className="mb-1.5 block text-[13px] font-semibold text-ink">
          {label}
        </label>
      )}
      {children}
      {error ? (
        <p id={`${id}-error`} className="mt-1.5 flex gap-1.5 text-[13px] leading-snug text-maroon">
          <Icon name="info" className="mt-px h-4 w-4" />
          {error}
        </p>
      ) : (
        hint && <p id={`${id}-hint`} className="mt-1.5 text-[12.5px] leading-snug text-ink-muted">{hint}</p>
      )}
    </div>
  );
}

const box = "min-h-[50px] w-full rounded-[var(--radius-field)] border bg-surface px-3 text-[16px] text-ink placeholder:text-ink-muted focus:border-2 focus:border-maroon focus:px-[11px] focus:outline-none";

export function TextInput({
  id, value, onChange, error, invalid, describedBy, placeholder, type = "text", inputMode, autoComplete = "off", maxLength,
}: {
  id: string; value: string; onChange: (v: string) => void; error?: string; invalid?: boolean; describedBy?: string; placeholder?: string;
  type?: "text" | "date" | "time"; inputMode?: "text" | "decimal"; autoComplete?: string; maxLength?: number;
}) {
  return (
    <input
      id={id}
      type={type}
      value={value}
      inputMode={inputMode}
      autoComplete={autoComplete}
      maxLength={maxLength}
      placeholder={placeholder}
      aria-invalid={error || invalid ? true : undefined}
      aria-describedby={error ? `${id}-error` : describedBy}
      onChange={(e) => onChange(e.target.value)}
      className={`${box} ${error || invalid ? "border-maroon" : "border-stone-300"}`}
    />
  );
}

export function TextArea({ id, value, onChange, error, placeholder }: { id: string; value: string; onChange: (v: string) => void; error?: string; placeholder?: string }) {
  return (
    <textarea
      id={id}
      value={value}
      rows={4}
      maxLength={4000}
      placeholder={placeholder}
      aria-invalid={error ? true : undefined}
      aria-describedby={error ? `${id}-error` : `${id}-hint`}
      onChange={(e) => onChange(e.target.value)}
      className={`${box} py-3 leading-relaxed ${error ? "border-maroon" : "border-stone-300"}`}
    />
  );
}

/** Money is typed in dollars; the big Bricolage figure is the prototype's price field. */
/** `invalid` turns the field red when the message lives elsewhere (the ticket cap box). */
export function MoneyInput({ id, value, onChange, error, invalid, locked }: { id: string; value: string; onChange: (v: string) => void; error?: string; invalid?: boolean; locked?: boolean }) {
  return (
    <div className={`flex min-h-[50px] items-center gap-1 rounded-[var(--radius-field)] border px-3 focus-within:border-2 focus-within:border-maroon focus-within:px-[11px] ${error || invalid ? "border-maroon" : "border-stone-300"} ${locked ? "bg-stone-50" : "bg-surface"}`}>
      <span className="font-display text-xl font-bold text-ink-muted">$</span>
      <input
        id={id}
        value={value}
        inputMode="decimal"
        autoComplete="off"
        placeholder="0"
        aria-invalid={error || invalid ? true : undefined}
        aria-describedby={error ? `${id}-error` : invalid ? "ticket-cap" : undefined}
        onChange={(e) => onChange(e.target.value)}
        className="min-w-0 flex-1 bg-transparent font-display text-xl font-bold tracking-[-0.02em] text-ink placeholder:text-stone-300 focus:text-maroon focus:outline-none"
      />
      {locked && <Icon name="lock" className="h-5 w-5 text-stone-500" />}
    </div>
  );
}

export function Segmented<T extends string | boolean>({ label, value, options, onChange }: { label: string; value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex gap-[3px] rounded-[var(--radius-field)] border border-stone-200 bg-stone-50 p-[3px]">
      {options.map(([v, text]) => {
        const on = v === value;
        return (
          <button
            key={String(v)}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(v)}
            className={`h-[42px] flex-1 rounded-lg text-sm font-semibold ${on ? "bg-surface text-ink shadow-[0_1px_3px_rgba(31,26,28,.15)]" : "text-ink-muted"}`}
          >
            {text}
          </button>
        );
      })}
    </div>
  );
}

export function Stepper({ id, value, min, max, onChange, unit }: { id: string; value: number; min: number; max: number; onChange: (v: number) => void; unit: [string, string] }) {
  const btn = "grid h-11 w-11 place-items-center rounded-full border border-stone-300 bg-surface text-ink disabled:opacity-40";
  return (
    <div className="flex items-center gap-4" id={id}>
      <button type="button" className={btn} aria-label={`Fewer ${unit[1]}`} disabled={value <= min} onClick={() => onChange(value - 1)}>
        <Icon name="minus" className="h-5 w-5" />
      </button>
      <output aria-live="polite" className="min-w-[72px] text-center font-display text-xl font-bold text-ink">
        {value} <span className="font-sans text-sm font-semibold text-ink-muted">{value === 1 ? unit[0] : unit[1]}</span>
      </output>
      <button type="button" className={btn} aria-label={`More ${unit[1]}`} disabled={value >= max} onClick={() => onChange(value + 1)}>
        <Icon name="plus" className="h-5 w-5" />
      </button>
    </div>
  );
}
