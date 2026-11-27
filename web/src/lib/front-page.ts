import type { Listing, RideDetails } from "./types";

export type Ride = Listing & { kind: "RIDE"; details: RideDetails };
export const isRide = (l: Listing): l is Ride => l.kind === "RIDE";
export const byDeparture = (a: Ride, b: Ride) => a.details.departsAt.localeCompare(b.details.departsAt);

const DAY = 86_400_000;

/**
 * What the front page shows: up to three rides leaving in the next two weeks, soonest first, then
 * everything else newest first. "Fresh today" only when the newest really is from today.
 */
export function frontPage(listings: Listing[], rides: Listing[], now: number) {
  const soon = rides
    .filter(isRide)
    .filter((r) => {
      const t = new Date(r.details.departsAt).getTime();
      return t > now && t - now < 14 * DAY;
    })
    .sort(byDeparture)
    .slice(0, 3);
  const rest = listings.filter((l) => !isRide(l));
  const fresh = rest.length > 0 && now - new Date(rest[0].createdAt).getTime() < DAY;
  return { soon, rest, fresh };
}
