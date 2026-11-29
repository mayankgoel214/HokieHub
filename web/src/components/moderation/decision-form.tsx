"use client";

import { useId, useState, useTransition } from "react";
import { decide, type Verdict } from "@/app/moderation/actions";

type Choice = { verdict: Verdict; label: string; strong?: boolean };

/** A reason, then one of two decisions. Nothing is sent without a written reason. */
export function DecisionForm({ targetId, subject, choices }: { targetId: string; subject: string; choices: [Choice, Choice] }) {
  const id = useId();
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, start] = useTransition();

  function choose(c: Choice) {
    setError(null);
    start(async () => {
      const result = await decide(c.verdict, targetId, reason);
      if (!result.ok) setError(result.error);
    });
  }

  return (
    <div className="mt-3 border-t border-stone-200 pt-3">
      <label htmlFor={id} className="block text-[13px] font-semibold text-ink">
        Why? <span className="font-normal text-ink-muted">Saved in the log with your name.</span>
      </label>
      <textarea
        id={id}
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        maxLength={500}
        rows={2}
        aria-describedby={`${id}-status`}
        className="mt-1.5 w-full rounded-[12px] border border-stone-300 bg-surface p-2.5 text-[15px] text-ink"
      />
      <div className="mt-2 flex gap-2" aria-busy={busy}>
        {choices.map((c) => (
          <button
            key={c.verdict}
            type="button"
            disabled={busy || reason.trim().length === 0}
            aria-label={`${c.label}: ${subject}`}
            onClick={() => choose(c)}
            className={`h-11 flex-1 rounded-[12px] text-[14.5px] font-semibold disabled:opacity-50 ${
              c.strong ? "bg-maroon text-white" : "border border-stone-300 bg-surface text-ink"
            }`}
          >
            {c.label}
          </button>
        ))}
      </div>
      <p id={`${id}-status`} role="status" className="text-[12.5px] text-maroon">
        {busy ? <span className="sr-only">Saving</span> : error}
      </p>
    </div>
  );
}
