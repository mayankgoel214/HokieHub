import Link from "next/link";
import { Icon } from "@/components/icon";
import { departureParts, priceParts } from "@/lib/format";
import type { Listing, RideDetails } from "@/lib/types";

/** Rides read as a timetable, not a gallery: the time is the headline, in orange. */
export function RideRow({ listing: l }: { listing: Listing & { kind: "RIDE"; details: RideDetails } }) {
  const t = departureParts(l.details.departsAt);
  const price = priceParts(l);
  const offering = l.details.role === "OFFERING";
  return (
    <Link
      href={`/listings/${l.id}`}
      className="grid grid-cols-[80px_1fr_auto] items-center gap-3 rounded-[var(--radius-card)] border border-stone-200 bg-surface py-3 pl-3 pr-3.5 active:bg-stone-50"
    >
      <div className="flex flex-col gap-px border-r border-dashed border-stone-300 pr-2.5 text-orange-text">
        <span className="whitespace-nowrap text-xs font-semibold">{t.day}</span>
        <span className="font-display text-[21px] font-bold leading-[1.05] tracking-[-0.02em]">
          {t.time}
          <small className="ml-px font-sans text-xs font-semibold">{t.meridiem}</small>
        </span>
      </div>
      <div className="min-w-0">
        <span className={`mb-[3px] block text-[11px] font-bold uppercase tracking-[.04em] ${offering ? "text-ink-muted" : "text-maroon"}`}>
          {offering ? `Offering · ${l.details.seats} ${l.details.seats === 1 ? "seat" : "seats"}` : `Looking · ${l.details.seats} ${l.details.seats === 1 ? "seat" : "seats"}`}
        </span>
        {/* Wraps instead of truncating: a cut-off destination is the one thing a ride row cannot afford. */}
        <p className="line-clamp-2 text-[15px] font-semibold leading-snug text-ink">
          {l.details.origin}
          <Icon name="arrow" className="mx-[5px] inline h-[15px] w-[15px] -translate-y-px align-middle text-stone-500" />
          {l.details.destination}
        </p>
        <p className="mt-[3px] truncate text-[12.5px] text-ink-muted">{l.owner.displayName}</p>
      </div>
      <div className="text-right font-display text-lg font-bold leading-[1.1] text-maroon">
        {price.amount}
        {price.unit && <small className="block font-sans text-[11.5px] font-semibold text-ink-muted">{price.unit}</small>}
      </div>
    </Link>
  );
}
