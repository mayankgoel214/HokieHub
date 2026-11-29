// The post form's rules and the request it sends. These mirror the API's ListingDraft limits and
// ListingRules (api/src/main/java/edu/vt/hokiehub/listing/) so a student sees a mistake on the
// phone before sending. The API still checks everything; this is for speed, not trust.

import type { ItemDetails, Kind, RideDetails, TicketDetails } from "./types";

export const CAMPUS = "America/New_York";

export type SubletForm = { title: string; body: string; price: string; area: string; startsOn: string; endsOn: string; bedrooms: number; furnished: boolean };
export type TicketForm = { title: string; body: string; price: string; sport: TicketDetails["sport"]; opponent: string; gameOn: string; faceValue: string };
export type RideForm = { title: string; body: string; price: string; role: RideDetails["role"]; origin: string; destination: string; date: string; time: string; seats: number };
export type ItemForm = { title: string; body: string; price: string; category: ItemDetails["category"]; condition: ItemDetails["condition"] };

export type PostForm =
  | ({ kind: "SUBLET" } & SubletForm)
  | ({ kind: "TICKET" } & TicketForm)
  | ({ kind: "RIDE" } & RideForm)
  | ({ kind: "ITEM" } & ItemForm);

export type Errors = Partial<Record<string, string>>;

export function blank(kind: Kind): PostForm {
  switch (kind) {
    case "SUBLET":
      return { kind, title: "", body: "", price: "", area: "", startsOn: "", endsOn: "", bedrooms: 1, furnished: true };
    case "TICKET":
      return { kind, title: "", body: "", price: "", sport: "FOOTBALL", opponent: "", gameOn: "", faceValue: "" };
    case "RIDE":
      return { kind, title: "", body: "", price: "", role: "OFFERING", origin: "Blacksburg", destination: "", date: "", time: "", seats: 3 };
    case "ITEM":
      return { kind, title: "", body: "", price: "", category: "FURNITURE", condition: "GOOD" };
  }
}

/** Switching lanes keeps what applies to every kind, so one mis-tap does not lose the typing. */
export function switchKind(from: PostForm | null, kind: Kind): PostForm {
  const next = blank(kind);
  if (!from) return next;
  return { ...next, title: from.title, body: from.body, price: from.price } as PostForm;
}

/** "$25", "25", "25.50" to cents. Null when it is not a price. */
export function toCents(text: string): number | null {
  const clean = text.replace(/[$,\s]/g, "");
  if (!/^\d+(\.\d{1,2})?$/.test(clean)) return null;
  return Math.round(Number(clean) * 100);
}

/** A ride's or ticket's title writes itself from the details; the student can still change it. */
export function suggestedTitle(form: PostForm): string {
  switch (form.kind) {
    case "TICKET": {
      const sport = { FOOTBALL: "Football", MENS_BASKETBALL: "Men's basketball", WOMENS_BASKETBALL: "Women's basketball" }[form.sport];
      if (!form.opponent.trim()) return "";
      const full = `${sport} vs ${form.opponent.trim()}, student ticket`;
      return full.length <= 90 ? full : `${sport} vs ${form.opponent.trim()}`.slice(0, 90).trim();
    }
    case "RIDE":
      if (!form.destination.trim()) return "";
      return (form.role === "OFFERING" ? `Driving to ${form.destination.trim()}` : `Looking for a ride to ${form.destination.trim()}`).slice(0, 90).trim();
    default:
      return "";
  }
}

export function effectiveTitle(form: PostForm): string {
  return form.title.trim() || suggestedTitle(form);
}

/** Today's date in Blacksburg as yyyy-mm-dd. */
export function campusToday(now: Date): string {
  return now.toLocaleDateString("en-CA", { timeZone: CAMPUS });
}

function dayNumber(isoDate: string): number {
  const [y, m, d] = isoDate.split("-").map(Number);
  return Date.UTC(y, m - 1, d) / 86_400_000;
}

/**
 * A wall-clock date and time in Blacksburg as an exact instant. Works across daylight saving:
 * guess as if UTC, read what Blacksburg's clock says at that instant, and correct by the gap.
 */
export function campusInstant(date: string, time: string): Date {
  const [y, mo, d] = date.split("-").map(Number);
  const [h, mi] = time.split(":").map(Number);
  const wanted = Date.UTC(y, mo - 1, d, h, mi);
  const offset = (instant: number) => {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone: CAMPUS, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit",
    }).formatToParts(new Date(instant));
    const get = (t: string) => Number(parts.find((p) => p.type === t)?.value);
    return Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute")) - instant;
  };
  let instant = wanted - offset(wanted);
  instant = wanted - offset(instant); // second pass settles the hour either side of a change
  // A time inside the spring-forward gap (2:30 when clocks jump 2:00 to 3:00) does not exist.
  // Move it forward by the gap, as the API's java.time does, rather than an hour back.
  const readBack = instant + offset(instant);
  if (readBack < wanted) instant += wanted - readBack;
  return new Date(instant);
}

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const TIME = /^\d{2}:\d{2}$/;

/** Field errors, keyed like the API's, so server errors land on the same fields. */
export function check(form: PostForm, now: Date): Errors {
  const e: Errors = {};
  const title = effectiveTitle(form);
  if (title.length < 3) e.title = "Give it a title of at least 3 characters.";
  else if (title.length > 90) e.title = "Keep the title under 90 characters.";
  if (form.body.trim().length > 4000) e.body = "Keep the description under 4,000 characters.";
  const price = toCents(form.price);
  if (price === null) e.priceCents = "Enter a price, like 25 or 0 for free.";

  const today = campusToday(now);
  switch (form.kind) {
    case "SUBLET": {
      if (form.area.trim().length < 2) e.area = "Name the area or complex, like The Edge or Downtown.";
      if (!DATE.test(form.startsOn)) e.startsOn = "Pick a move in date.";
      if (!DATE.test(form.endsOn)) e.endsOn = "Pick a move out date.";
      if (!e.startsOn && !e.endsOn) {
        const days = dayNumber(form.endsOn) - dayNumber(form.startsOn);
        if (dayNumber(form.startsOn) < dayNumber(today) - 31) e.startsOn = "This sublet started more than a month ago.";
        if (days <= 0) e.endsOn = "Move out has to be after move in.";
        else if (days < 14) e.endsOn = "A sublet needs to be at least two weeks long.";
        else if (days > 400) e.endsOn = "That is longer than a lease. Check the move out date.";
        else if (dayNumber(form.endsOn) < dayNumber(today)) e.endsOn = "This sublet has already ended.";
      }
      if (price !== null && price > 1_000_000) e.priceCents = "That rent looks too high. Check the amount.";
      break;
    }
    case "TICKET": {
      if (form.opponent.trim().length < 2) e.opponent = "Who is the game against?";
      if (!DATE.test(form.gameOn)) e.gameOn = "Pick the game date.";
      else if (dayNumber(form.gameOn) < dayNumber(today)) e.gameOn = "This game has already happened.";
      const face = toCents(form.faceValue);
      if (face === null) e.faceValueCents = "Enter the face value printed on the ticket.";
      else if (face > 100_000) e.faceValueCents = "That face value looks too high.";
      if (price !== null && face !== null && price > face) {
        e.priceCents = "Virginia Tech does not allow student tickets to be sold above face value.";
      }
      break;
    }
    case "RIDE": {
      if (form.origin.trim().length < 2) e.origin = "Where are you leaving from?";
      if (form.destination.trim().length < 2) e.destination = "Where are you going?";
      else if (form.origin.trim().toLowerCase() === form.destination.trim().toLowerCase()) e.destination = "Where you are going has to differ from where you leave.";
      if (!DATE.test(form.date)) e.departsAt = "Pick the day you leave.";
      else if (!TIME.test(form.time)) e.departsAt = "Pick the time you leave.";
      else {
        const at = campusInstant(form.date, form.time).getTime();
        if (at <= now.getTime()) e.departsAt = "That time has passed.";
        else if (at > now.getTime() + 120 * 86_400_000) e.departsAt = "Rides can be posted up to four months ahead.";
      }
      if (form.seats < 1 || form.seats > 7) e.seats = "Between 1 and 7 seats.";
      if (price !== null && price > 50_000) e.priceCents = "That cost share looks too high.";
      break;
    }
    case "ITEM": {
      if (price !== null && price > 1_000_000) e.priceCents = "That price looks too high. Check the amount.";
      break;
    }
  }
  return e;
}

/** The exact JSON the API's ListingDraft expects. Only call after check() found nothing. */
export function toRequest(form: PostForm): Record<string, unknown> {
  const common = { kind: form.kind, title: effectiveTitle(form), body: form.body.trim(), priceCents: toCents(form.price) };
  switch (form.kind) {
    case "SUBLET":
      return { ...common, area: form.area.trim(), startsOn: form.startsOn, endsOn: form.endsOn, bedrooms: form.bedrooms, furnished: form.furnished };
    case "TICKET":
      return { ...common, sport: form.sport, opponent: form.opponent.trim(), gameOn: form.gameOn, faceValueCents: toCents(form.faceValue) };
    case "RIDE":
      return { ...common, role: form.role, origin: form.origin.trim(), destination: form.destination.trim(), departsAt: campusInstant(form.date, form.time).toISOString(), seats: form.seats };
    case "ITEM":
      return { ...common, category: form.category, condition: form.category === "SERVICES" ? "NOT_APPLICABLE" : form.condition };
  }
}

export type PostOutcome =
  | { ok: true; id: string }
  | { ok: false; reason: "signed-out" }
  | { ok: false; reason: "invalid"; errors: Errors }
  | { ok: false; reason: "error"; message: string };

/** What the API's answer means for the form. 422 errors land on the same field names. */
export function interpret(status: number, body: unknown): PostOutcome {
  const b = (body ?? {}) as { id?: unknown; errors?: unknown; detail?: unknown };
  if (status === 201 && typeof b.id === "string") return { ok: true, id: b.id };
  if (status === 401) return { ok: false, reason: "signed-out" };
  if (status === 422 && b.errors && typeof b.errors === "object") return { ok: false, reason: "invalid", errors: b.errors as Errors };
  // Only the API's own plain-language refusals are shown as written; anything else (a 400 from
  // a framework, a 500) gets a calm generic message instead of internals.
  if ((status === 403 || status === 409 || status === 429) && typeof b.detail === "string") return { ok: false, reason: "error", message: b.detail };
  return { ok: false, reason: "error", message: "Something went wrong posting this. Your listing is still here; try again in a minute." };
}
