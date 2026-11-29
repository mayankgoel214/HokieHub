import { describe, expect, it } from "vitest";
import { ago, agoPhrase, bigDate, daysUntil, departureParts, dollars, priceParts, stayLength, stayMonths, isSoon, keyLine, priceLabel, shortDate } from "./format";
import type { Listing } from "./types";

const base = { id: "1", title: "t", body: "", status: "OPEN" as const, held: false, photos: [], createdAt: "2026-11-27T12:00:00Z", owner: { id: "o", displayName: "Jane D.", verifiedVt: true, memberSince: "2025-08-20T12:00:00Z" } };

describe("prices", () => {
  it("drops cents on whole dollars and says Free for zero", () => {
    expect(dollars(4000)).toBe("$40");
    expect(dollars(1250)).toBe("$12.50");
    expect(dollars(0)).toBe("Free");
  });

  it("says what the price is per", () => {
    const sublet: Listing = { ...base, kind: "SUBLET", priceCents: 65000, details: { area: "The Edge", startsOn: "2027-01-15", endsOn: "2027-05-15", bedrooms: 1, furnished: true } };
    const ride: Listing = { ...base, kind: "RIDE", priceCents: 2000, details: { role: "OFFERING", origin: "Blacksburg", destination: "Tysons", departsAt: "2026-12-12T19:00:00Z", seats: 3 } };
    const tutoring: Listing = { ...base, kind: "ITEM", priceCents: 2500, details: { category: "SERVICES", condition: "NOT_APPLICABLE" } };
    expect(priceLabel(sublet)).toBe("$650/mo");
    expect(priceLabel(ride)).toBe("$20/seat");
    expect(priceLabel(tutoring)).toBe("$25/hr");
  });
});

describe("dates", () => {
  it("shows a calendar date without sliding a day across time zones", () => {
    expect(shortDate("2027-01-01")).toBe("Jan 1");
    expect(shortDate("2026-12-31")).toBe("Dec 31");
  });

  it("shows ride times in Blacksburg time", () => {
    const ride: Listing = { ...base, kind: "RIDE", priceCents: 2000, details: { role: "OFFERING", origin: "Blacksburg", destination: "Tysons", departsAt: "2026-12-12T19:00:00Z", seats: 3 } };
    expect(keyLine(ride)).toBe("3 seats · Sat, Dec 12 · 2 PM");
  });

  it("reads as a phrase in a sentence, never \"just now ago\"", () => {
    const now = new Date("2026-11-27T12:00:00Z");
    expect(agoPhrase("2026-11-27T11:59:40Z", now)).toBe("just now");
    expect(agoPhrase("2026-11-27T07:00:00Z", now)).toBe("5h ago");
  });

  it("says how long ago, briefly", () => {
    const now = new Date("2026-11-27T12:00:00Z");
    expect(ago("2026-11-27T11:59:40Z", now)).toBe("just now");
    expect(ago("2026-11-27T11:15:00Z", now)).toBe("45m");
    expect(ago("2026-11-27T07:00:00Z", now)).toBe("5h");
    expect(ago("2026-11-25T12:00:00Z", now)).toBe("2d");
  });
});

describe("soon", () => {
  const now = new Date("2026-11-27T12:00:00Z");
  it("is true for a ride leaving within three days and false for next week", () => {
    const ride = (at: string): Listing => ({ ...base, kind: "RIDE", priceCents: 0, details: { role: "OFFERING", origin: "a", destination: "b", departsAt: at, seats: 1 } });
    expect(isSoon(ride("2026-11-28T12:00:00Z"), now)).toBe(true);
    expect(isSoon(ride("2026-12-05T12:00:00Z"), now)).toBe(false);
  });
});

describe("campus calendar", () => {
  it("counts days by the Virginia date, also in daylight saving time", () => {
    // 11:30pm on 9 Oct in Blacksburg is already 10 Oct in UTC
    const lateNight = new Date("2026-10-10T03:30:00Z");
    expect(daysUntil("2026-10-10", lateNight)).toBe(1);
    expect(daysUntil("2026-10-09", lateNight)).toBe(0);
  });

  it("shows an old listing's date as the Virginia date", () => {
    const now = new Date("2026-11-27T12:00:00Z");
    expect(ago("2026-11-02T02:00:00Z", now)).toBe("Nov 1");
  });
});

describe("prototype pieces", () => {
  it("splits a ride's departure for the big time block, in Blacksburg time", () => {
    expect(departureParts("2026-12-12T19:00:00Z")).toEqual({ day: "Sat Dec 12", time: "2:00", meridiem: "PM" });
  });

  it("gives a ticket at face value the face value label, and one below it none", () => {
    const t = (price: number): Listing => ({ ...base, kind: "TICKET", priceCents: price, details: { sport: "FOOTBALL", opponent: "Clemson", gameOn: "2026-12-01", faceValueCents: 2500 } });
    expect(priceParts(t(2500))).toEqual({ amount: "$25", unit: " face value" });
    expect(priceParts(t(1500))).toEqual({ amount: "$15", unit: "" });
  });

  it("describes a summer sublet the way the prototype does", () => {
    expect(bigDate("2027-06-01")).toEqual({ big: "Jun 1", sub: "Tuesday, 2027" });
    expect(stayLength("2027-06-01", "2027-07-31")).toBe("2 months, 60 nights");
    expect(stayMonths("2027-06-01", "2027-07-31")).toEqual(["Jun", "Jul"]);
  });

  it("says nights only for a stay under a month", () => {
    expect(stayLength("2027-06-01", "2027-06-20")).toBe("19 nights");
  });
});
