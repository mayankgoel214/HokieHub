"use client";

import { useState, useTransition } from "react";
import { unblock } from "@/app/safety/actions";

export function UnblockButton({ memberId, name }: { memberId: string; name: string }) {
  const [error, setError] = useState<string | null>(null);
  const [busy, start] = useTransition();
  return (
    <span className="flex flex-col items-end">
      <button
        type="button"
        disabled={busy}
        aria-label={`Unblock ${name}`}
        onClick={() => start(async () => {
          const result = await unblock(memberId);
          if (!result.ok) setError(result.error);
        })}
        className="h-9 rounded-full border border-stone-300 bg-surface px-4 text-[13.5px] font-semibold text-ink disabled:opacity-60"
      >
        {busy ? "..." : "Unblock"}
      </button>
      {error && <span role="status" className="mt-1 text-xs text-maroon">{error}</span>}
    </span>
  );
}
