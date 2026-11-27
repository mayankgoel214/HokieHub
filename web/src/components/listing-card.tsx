import Link from "next/link";
import { AshlarCover } from "@/components/ashlar-cover";
import { ago, isSoon, keyLine, LANE_LABEL, priceLabel } from "@/lib/format";
import type { Listing } from "@/lib/types";

export function ListingCard({ listing }: { listing: Listing }) {
  const soon = isSoon(listing);
  return (
    <Link
      href={`/listings/${listing.id}`}
      className="block overflow-hidden rounded-[var(--radius-card)] border border-stone-200 bg-surface active:bg-stone-50"
    >
      <div className="relative aspect-[4/5]">
        <AshlarCover seed={listing.id} className="absolute inset-0 h-full w-full" />
        <span className="absolute left-2 top-2 rounded-full bg-surface px-2 py-0.5 text-xs text-ink">{LANE_LABEL[listing.kind]}</span>
        {soon && (
          <span className="absolute bottom-2 left-2 rounded-full bg-orange px-2 py-0.5 text-xs font-semibold text-ink">Soon</span>
        )}
      </div>
      <div className="p-2.5">
        <p className="font-display text-[17px] font-semibold text-maroon tabular">{priceLabel(listing)}</p>
        <p className="mt-0.5 line-clamp-2 text-sm leading-snug text-ink">{listing.title}</p>
        <p className={`mt-1 line-clamp-1 text-xs tabular ${soon ? "text-orange-text" : "text-ink-muted"}`}>{keyLine(listing)}</p>
        <p className="mt-0.5 text-xs text-ink-muted">
          {listing.owner.displayName} · {ago(listing.createdAt)}
        </p>
      </div>
    </Link>
  );
}
