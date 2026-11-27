import type { Listing } from "./types";

const CAMPUS = "America/New_York";

export function dollars(cents: number): string {
  if (cents === 0) return "Free";
  const whole = cents % 100 === 0;
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: whole ? 0 : 2,
    maximumFractionDigits: whole ? 0 : 2,
  }).format(cents / 100);
}

/** "$650/mo", "$20/seat", "$25/hr" so a price never reads as a total when it is not. */
export function priceLabel(l: Listing): string {
  const p = dollars(l.priceCents);
  if (l.priceCents === 0) return p;
  switch (l.kind) {
    case "SUBLET":
      return `${p}/mo`;
    case "RIDE":
      return `${p}/seat`;
    case "ITEM":
      return l.details.category === "SERVICES" ? `${p}/hr` : p;
    case "TICKET":
      return p;
  }
}

/** Dates arrive as yyyy-mm-dd (a Virginia calendar date). Format without shifting time zones. */
export function shortDate(isoDate: string): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
}

export function departure(iso: string): string {
  return new Date(iso).toLocaleString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: CAMPUS,
  });
}

/** "Sat, Dec 12 · 2 PM": short enough for a card, minutes only when they are not :00. */
export function shortDeparture(iso: string): string {
  const d = new Date(iso);
  const day = d.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: CAMPUS });
  const time = d
    .toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: CAMPUS })
    .replace(":00", "");
  return `${day} · ${time}`;
}

export function ago(iso: string, now: Date = new Date()): string {
  const minutes = Math.max(0, Math.round((now.getTime() - new Date(iso).getTime()) / 60000));
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h`;
  const days = Math.round(hours / 24);
  if (days < 7) return `${days}d`;
  // The Virginia calendar date, so a post at 9pm Eastern does not show as the next day.
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: CAMPUS });
}

const SPORT = { FOOTBALL: "Football", MENS_BASKETBALL: "Men's basketball", WOMENS_BASKETBALL: "Women's basketball" } as const;

export const LANE_LABEL = { SUBLET: "Sublet", TICKET: "Ticket", RIDE: "Ride", ITEM: "Market" } as const;

/** The one line under a title that says what matters most for that kind. */
export function keyLine(l: Listing): string {
  switch (l.kind) {
    case "SUBLET":
      return `${l.details.area} · ${shortDate(l.details.startsOn)} to ${shortDate(l.details.endsOn)}`;
    case "TICKET":
      return `${SPORT[l.details.sport]} vs ${l.details.opponent} · ${shortDate(l.details.gameOn)}`;
    case "RIDE":
      return `${l.details.role === "OFFERING" ? `${l.details.seats} seats` : "Looking"} · ${shortDeparture(l.details.departsAt)}`;
    case "ITEM":
      return l.details.condition === "NOT_APPLICABLE" ? "Service" : CONDITION[l.details.condition];
  }
}

const CONDITION = { NEW: "New", LIKE_NEW: "Like new", GOOD: "Good", FAIR: "Fair", NOT_APPLICABLE: "" } as const;

/** Orange means time in Ashlar: true when this listing is about to happen. */
export function isSoon(l: Listing, now: Date = new Date()): boolean {
  const day = 86_400_000;
  if (l.kind === "RIDE") return new Date(l.details.departsAt).getTime() - now.getTime() < 3 * day;
  if (l.kind === "TICKET") return daysUntil(l.details.gameOn, now) <= 3;
  return false;
}

/** Whole days from today in Blacksburg to a calendar date, with no daylight saving drift. */
export function daysUntil(isoDate: string, now: Date = new Date()): number {
  const today = now.toLocaleDateString("en-CA", { timeZone: CAMPUS }); // yyyy-mm-dd
  const [y1, m1, d1] = today.split("-").map(Number);
  const [y2, m2, d2] = isoDate.split("-").map(Number);
  return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86_400_000);
}
