"use client";

import { useState, useTransition } from "react";
import { changeStatus } from "@/app/listings/actions";
import type { Control } from "@/lib/my-listings";

/** An owner's buttons for one listing. Closing is final, so it takes a second tap. */
export function ListingControls({ listingId, title, controls, wide = false }: { listingId: string; title: string; controls: Control[]; wide?: boolean }) {
  const [arming, setArming] = useState<Control | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, start] = useTransition();

  function tap(c: Control) {
    setError(null);
    if (c.confirm && arming?.to !== c.to) {
      setArming(c);
      return;
    }
    setArming(null);
    start(async () => {
      const result = await changeStatus(listingId, c.to);
      if (!result.ok) setError(result.error);
    });
  }

  if (controls.length === 0) return null;
  const size = wide ? "h-[52px] flex-1 rounded-[14px] text-[15px]" : "h-9 rounded-full px-3.5 text-[13.5px]";
  return (
    <div>
      <div className={`flex gap-2 ${wide ? "" : "flex-wrap"}`} aria-busy={busy}>
        {controls.map((c) => {
          const armed = arming?.to === c.to;
          return (
            <button
              key={c.to}
              type="button"
              disabled={busy}
              aria-label={armed ? `Confirm: ${c.label.toLowerCase()} for ${title}` : `${c.label}: ${title}`}
              onClick={() => tap(c)}
              className={`${size} font-semibold disabled:opacity-60 ${
                armed ? "bg-maroon text-white" : c.confirm ? "border border-maroon text-maroon" : "border border-stone-300 bg-surface text-ink"
              }`}
            >
              {busy ? "..." : armed ? "Tap again to confirm" : c.label}
            </button>
          );
        })}
      </div>
      {/* Always in the page, so screen readers announce what appears in it. */}
      <p role="status" className={`text-[12.5px] ${error || arming ? (wide ? "mt-2 text-center" : "mt-1.5") : ""} ${error ? "text-maroon" : "text-ink-muted"}`}>
        {busy ? <span className="sr-only">Saving</span> : (error ?? arming?.hint)}
      </p>
    </div>
  );
}
