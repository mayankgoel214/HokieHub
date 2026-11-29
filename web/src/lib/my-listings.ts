import type { Kind, Listing, Status } from "./types";

export type Control = { to: Status; label: string; hint: string; confirm: boolean };

/** Each lane's own word for "this is done", so the button says what the student did. */
const CLOSE_LABEL: Record<Kind, string> = { SUBLET: "Mark taken", TICKET: "Mark sold", RIDE: "Mark full", ITEM: "Mark sold" };

/**
 * The buttons an owner gets, mirroring Status.next() in the API. Closing is final (a taken
 * listing never reappears by accident), so only that one asks for a second tap.
 */
export function controls(l: Listing): Control[] {
  const close: Control = { to: "CLOSED", label: CLOSE_LABEL[l.kind], hint: "Closed listings leave the feed for good and cannot reopen.", confirm: true };
  switch (l.status) {
    case "OPEN":
      return [{ to: "PENDING", label: "Mark pending", hint: "Holding it for someone. It leaves the feed; your chats stay.", confirm: false }, close];
    case "PENDING":
      return [{ to: "OPEN", label: "Put back on the feed", hint: "The deal fell through.", confirm: false }, close];
    case "CLOSED":
      return [];
  }
}

/** A ride that has left, a game that was played, a sublet that is over: worth a nudge to close. */
export function ended(l: Listing, now: Date = new Date()): boolean {
  const today = now.toLocaleDateString("en-CA", { timeZone: "America/New_York" }); // yyyy-mm-dd, Blacksburg's date
  switch (l.kind) {
    case "RIDE":
      return new Date(l.details.departsAt).getTime() < now.getTime();
    case "TICKET":
      return l.details.gameOn < today;
    case "SUBLET":
      return l.details.endsOn < today;
    case "ITEM":
      return false;
  }
}

export function shelve(listings: Listing[]): { live: Listing[]; closed: Listing[] } {
  return { live: listings.filter((l) => l.status !== "CLOSED"), closed: listings.filter((l) => l.status === "CLOSED") };
}
