"use client"; // asks for the page again on a timer until the API answers

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

const RETRY_EVERY_MS = 8_000;
const GIVE_UP_AFTER_MS = 120_000;

/**
 * On free hosting the API sleeps when nobody is using it and takes up to a minute to start. Whoever
 * wakes it sees the page fill in by itself, not an outage they have to know to refresh. A real
 * outage still says so, after two minutes.
 */
export function WakingUp() {
  const router = useRouter();
  const [gaveUp, setGaveUp] = useState(false);

  useEffect(() => {
    if (gaveUp) return;
    const retry = setInterval(() => router.refresh(), RETRY_EVERY_MS);
    const stop = setTimeout(() => setGaveUp(true), GIVE_UP_AFTER_MS);
    return () => {
      clearInterval(retry);
      clearTimeout(stop);
    };
  }, [router, gaveUp]);

  return (
    <div role="status" className="mx-4 mt-5 rounded-[var(--radius-card)] border border-stone-200 bg-surface px-5 py-10 text-center">
      <p className="font-display text-lg font-semibold text-ink">{gaveUp ? "Can't reach HokieHub right now" : "Waking HokieHub up"}</p>
      <p className="mt-1 text-sm text-ink-muted">
        {gaveUp ? "Nothing is lost. Try again in a few minutes." : "It rests when campus is quiet. This can take up to a minute, and the page fills in by itself."}
      </p>
      {gaveUp && (
        <button
          type="button"
          onClick={() => {
            setGaveUp(false);
            router.refresh();
          }}
          className="mt-4 h-11 rounded-[14px] border border-stone-300 px-5 text-[15px] font-semibold text-ink"
        >
          Try again
        </button>
      )}
    </div>
  );
}
