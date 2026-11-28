"use client";

import { useState, useTransition } from "react";
import { startChat } from "@/app/chats/actions";
import { Icon } from "@/components/icon";

export function MessageButton({ listingId, name }: { listingId: string; name: string }) {
  const [error, setError] = useState<string | null>(null);
  const [opening, start] = useTransition();
  return (
    <>
      {error && <p role="status" className="mb-2 text-center text-[13px] text-maroon">{error}</p>}
      <button
        type="button"
        disabled={opening}
        onClick={() =>
          start(async () => {
            const outcome = await startChat(listingId); // redirects on success or when signed out
            if (outcome?.error) setError(outcome.error);
          })
        }
        className="flex h-[52px] w-full items-center justify-center gap-2 rounded-[14px] bg-maroon text-base font-bold text-white active:bg-maroon-deep disabled:opacity-70"
      >
        <Icon name="chat" />
        {opening ? "Opening chat..." : `Message ${name}`}
      </button>
    </>
  );
}
