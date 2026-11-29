"use client";

import { Icon } from "@/components/icon";
import { ReportSheet } from "@/components/safety/report-sheet";

export function ReportListingLink({ listingId }: { listingId: string }) {
  return (
    <ReportSheet
      kind="listing"
      targetId={listingId}
      trigger={(open) => (
        <button type="button" onClick={open} className="mx-auto mt-4 flex items-center gap-1.5 text-[13px] font-semibold text-ink-muted underline-offset-2 hover:underline">
          <Icon name="flag" className="h-4 w-4" />
          Report this listing
        </button>
      )}
    />
  );
}
