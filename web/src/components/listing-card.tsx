import Link from "next/link";
import { AshlarCover } from "@/components/ashlar-cover";
import { ListingPhoto } from "@/components/photos/listing-photo";
import { ago, LANE_LABEL, priceParts, shortDate, shortDeparture } from "@/lib/format";
import type { Listing } from "@/lib/types";

const CATEGORY = {
  TEXTBOOKS: "Textbooks", FURNITURE: "Furniture", ELECTRONICS: "Electronics", KITCHEN: "Kitchen", CLOTHING: "Clothing",
  BIKES: "Bikes", GAME_DAY: "Game day", SERVICES: "Service", OTHER: "Other",
} as const;

/** The orange line: when it happens. Only listings that happen at a time get one. */
function when(l: Listing): string | null {
  switch (l.kind) {
    case "SUBLET":
      return `${shortDate(l.details.startsOn)} to ${shortDate(l.details.endsOn)}`;
    case "TICKET":
      return shortDate(l.details.gameOn);
    case "RIDE":
      return shortDeparture(l.details.departsAt);
    case "ITEM":
      return null;
  }
}

function place(l: Listing): string {
  switch (l.kind) {
    case "SUBLET":
      return l.details.area;
    case "TICKET":
      return l.details.sport === "FOOTBALL" ? "Lane Stadium" : "Cassell Coliseum";
    case "RIDE":
      return `To ${l.details.destination}`;
    case "ITEM":
      return CATEGORY[l.details.category];
  }
}

export function ListingCard({ listing: l }: { listing: Listing }) {
  const price = priceParts(l);
  const time = when(l);
  return (
    <Link href={`/listings/${l.id}`} className="block overflow-hidden rounded-[var(--radius-card)] border border-stone-200 bg-surface active:bg-stone-50">
      <div className="relative h-[168px]">
        {l.photos[0] ? (
          <ListingPhoto photo={l.photos[0]} alt="" className="absolute inset-0 h-full w-full object-cover" />
        ) : (
          <AshlarCover seed={l.id} className="absolute inset-0 h-full w-full" />
        )}
        <span className="absolute left-2 top-2 rounded-full bg-surface px-[9px] py-1 text-xs font-semibold text-ink shadow-[0_1px_2px_rgba(31,26,28,.12)]">
          {LANE_LABEL[l.kind]}
        </span>
        {l.kind === "TICKET" && <TicketStub opponent={l.details.opponent} />}
      </div>
      <div className="px-[11px] pb-3 pt-2.5">
        <p className="font-display text-lg font-bold tracking-[-0.01em] text-maroon">
          {price.amount}
          {price.unit && <small className="ml-px font-sans text-[12.5px] font-semibold text-ink-muted">{price.unit}</small>}
        </p>
        <h3 className="mt-0.5 line-clamp-2 text-sm font-medium leading-[1.3] text-ink">{l.title}</h3>
        {time && <p className="mt-[5px] text-[12.5px] font-semibold text-orange-text">{time}</p>}
        <p className="mt-[3px] line-clamp-1 text-[12.5px] text-ink-muted">
          {place(l)} · {ago(l.createdAt)}
        </p>
      </div>
    </Link>
  );
}

/** A torn-off ticket stub laid across the wall: the opponent, at a glance. */
function TicketStub({ opponent }: { opponent: string }) {
  return (
    <div
      className="absolute left-1/2 top-[57%] flex -translate-x-1/2 -translate-y-1/2 -rotate-[4deg] items-center gap-2 whitespace-nowrap rounded-md bg-surface px-3 py-[7px] shadow-[0_6px_16px_-6px_rgba(31,26,28,.35)]"
      style={{
        mask: "radial-gradient(circle 6px at 0 50%,#0000 98%,#000) left/51% 100% no-repeat,radial-gradient(circle 6px at 100% 50%,#0000 98%,#000) right/51% 100% no-repeat",
        WebkitMask: "radial-gradient(circle 6px at 0 50%,#0000 98%,#000) left/51% 100% no-repeat,radial-gradient(circle 6px at 100% 50%,#0000 98%,#000) right/51% 100% no-repeat",
      }}
    >
      <b className="max-w-[110px] truncate font-display text-base font-extrabold tracking-[-0.02em] text-maroon">vs {opponent}</b>
      <span className="border-l border-dashed border-stone-300 pl-[9px] text-[9px] font-bold uppercase leading-tight tracking-[.06em] text-ink-muted">Student</span>
    </div>
  );
}
