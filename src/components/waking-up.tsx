"use client"; // re-requests the page on a timer until the listings load

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";

const RETRY_EVERY_MS = 8_000;
const GIVE_UP_AFTER_MS = 120_000;

/**
 * The API sleeps when nobody is using it and takes most of a minute to start.
 * The visitor who wakes it should see the listings arrive, not an outage
 * message they have to know to refresh — but a real outage still has to say so
 * eventually, so this gives up after two minutes.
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
    <div className="flex min-h-[400px] items-center justify-center rounded-lg border-2 border-dashed">
      <div className="max-w-md text-center" role="status">
        <h3 className="text-lg font-semibold">
          {gaveUp ? "The marketplace is unreachable" : "Loading the listings…"}
        </h3>
        <p className="text-muted-foreground mt-2 text-pretty">
          {gaveUp
            ? "The listings service did not respond. This is not an empty marketplace — nothing could be loaded at all."
            : "The marketplace goes to sleep when it is quiet. It can take up to a minute to start, and this page will update by itself."}
        </p>
        {gaveUp && (
          <Button
            variant="outline"
            className="mt-4"
            onClick={() => {
              setGaveUp(false);
              router.refresh();
            }}
          >
            Try again
          </Button>
        )}
      </div>
    </div>
  );
}
