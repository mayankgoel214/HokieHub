import { describe, expect, it } from "vitest";
import { blank, campusInstant, check, interpret, suggestedTitle, switchKind, toCents, toRequest, type PostForm } from "./post";

// Thursday 27 November 2026, noon in Blacksburg (the API's ListingRulesTest uses the same moment).
const NOW = new Date("2026-11-27T17:00:00Z");

const sublet = (startsOn: string, endsOn: string): PostForm => ({
  ...(blank("SUBLET") as Extract<PostForm, { kind: "SUBLET" }>), title: "Spring sublet at Foxridge", price: "600", area: "Foxridge", startsOn, endsOn,
});
const ticket = (price: string, faceValue: string, gameOn = "2026-11-29"): PostForm => ({
  ...(blank("TICKET") as Extract<PostForm, { kind: "TICKET" }>), price, faceValue, gameOn, opponent: "Clemson",
});
const ride = (date: string, time: string, destination = "Tysons"): PostForm => ({
  ...(blank("RIDE") as Extract<PostForm, { kind: "RIDE" }>), price: "20", date, time, destination,
});

describe("prices", () => {
  it.each([["25", 2500], ["$25", 2500], ["25.5", 2550], ["1,200", 120000], ["0", 0]])("reads %s", (text, cents) => {
    expect(toCents(text)).toBe(cents);
  });
  it.each(["", "abc", "-5", "2.555", "25 dollars"])("refuses %s", (text) => {
    expect(toCents(text)).toBeNull();
  });
});

describe("the same rules as the API", () => {
  it("accepts a spring semester sublet", () => {
    expect(check(sublet("2027-01-15", "2027-05-15"), NOW)).toEqual({});
  });

  it("refuses a sublet that ends before it starts, or is only a week", () => {
    expect(check(sublet("2027-05-01", "2027-01-01"), NOW).endsOn).toBeDefined();
    expect(check(sublet("2026-11-28", "2026-12-05"), NOW).endsOn).toBe("A sublet needs to be at least two weeks long.");
  });

  it("caps a ticket at face value with VT's reason", () => {
    expect(check(ticket("25", "25"), NOW)).toEqual({});
    expect(check(ticket("26", "25"), NOW).priceCents).toBe("Virginia Tech does not allow student tickets to be sold above face value.");
  });

  it("refuses a game that already happened", () => {
    expect(check(ticket("25", "25", "2026-11-26"), NOW).gameOn).toBeDefined();
  });

  it("refuses a ride that left, or goes nowhere", () => {
    expect(check(ride("2026-11-27", "11:00"), NOW).departsAt).toBe("That time has passed.");
    expect(check(ride("2026-11-27", "13:00"), NOW)).toEqual({});
    expect(check(ride("2026-12-01", "09:00", " blacksburg "), NOW).destination).toBeDefined();
  });

  it("writes a ride's and a ticket's title from the details", () => {
    expect(toRequest(ride("2026-12-12", "14:00")).title).toBe("Driving to Tysons");
    expect(toRequest(ticket("25", "25")).title).toBe("Football vs Clemson, student ticket");
  });

  it("asks for a title on an item", () => {
    const item: PostForm = { ...(blank("ITEM") as Extract<PostForm, { kind: "ITEM" }>), price: "40" };
    expect(check(item, NOW).title).toBeDefined();
  });
});

describe("the request", () => {
  it("sends a ride's time as the exact instant in Blacksburg, in winter and in summer", () => {
    expect(campusInstant("2026-12-12", "14:00").toISOString()).toBe("2026-12-12T19:00:00.000Z"); // EST
    expect(campusInstant("2027-06-12", "14:00").toISOString()).toBe("2027-06-12T18:00:00.000Z"); // EDT
    expect(campusInstant("2027-03-14", "03:30").toISOString()).toBe("2027-03-14T07:30:00.000Z"); // the morning clocks change
  });

  it("matches the API's ListingDraft field names", () => {
    expect(toRequest(ticket("20", "25"))).toEqual({
      kind: "TICKET", title: "Football vs Clemson, student ticket", body: "", priceCents: 2000,
      sport: "FOOTBALL", opponent: "Clemson", gameOn: "2026-11-29", faceValueCents: 2500,
    });
  });

  it("sends no condition for a service", () => {
    const tutoring: PostForm = { ...(blank("ITEM") as Extract<PostForm, { kind: "ITEM" }>), title: "Calc 2 tutoring", price: "25", category: "SERVICES" };
    expect(toRequest(tutoring).condition).toBe("NOT_APPLICABLE");
  });
});

describe("the API's answer", () => {
  it("opens the new listing on 201", () => {
    expect(interpret(201, { id: "abc" })).toEqual({ ok: true, id: "abc" });
  });
  it("asks to sign in on 401", () => {
    expect(interpret(401, null)).toEqual({ ok: false, reason: "signed-out" });
  });
  it("puts 422 errors on their fields", () => {
    expect(interpret(422, { errors: { priceCents: "too high" } })).toEqual({ ok: false, reason: "invalid", errors: { priceCents: "too high" } });
  });
  it("shows the server's own words for anything else", () => {
    expect(interpret(409, { detail: "Taken" })).toEqual({ ok: false, reason: "error", message: "Taken" });
    expect(interpret(429, { detail: "Try again tomorrow." })).toEqual({ ok: false, reason: "error", message: "Try again tomorrow." });
    expect(interpret(500, "oops")).toMatchObject({ ok: false, reason: "error" });
  });
  it("never shows a framework's internals", () => {
    const outcome = interpret(400, { detail: "Failed to read request" });
    expect(outcome).toMatchObject({ ok: false, reason: "error" });
    expect(JSON.stringify(outcome)).not.toContain("Failed to read request");
  });
});

describe("review fixes", () => {
  it("moves a time in the spring-forward gap forward, as the API does", () => {
    expect(campusInstant("2027-03-14", "02:30").toISOString()).toBe("2027-03-14T07:30:00.000Z"); // 3:30 EDT
    expect(campusInstant("2026-11-01", "01:30").toISOString()).toBe("2026-11-01T05:30:00.000Z"); // fall back: first 1:30
  });

  it("never suggests a title longer than the limit", () => {
    const long: PostForm = { ...(blank("TICKET") as Extract<PostForm, { kind: "TICKET" }>), sport: "WOMENS_BASKETBALL", opponent: "x".repeat(60) };
    expect(suggestedTitle(long).length).toBeLessThanOrEqual(90);
    expect(check({ ...long, price: "5", faceValue: "5", gameOn: "2026-12-01" }, NOW).title).toBeUndefined();
  });

  it("keeps title, description and price when switching lanes", () => {
    const typed: PostForm = { ...(blank("ITEM") as Extract<PostForm, { kind: "ITEM" }>), title: "Desk", body: "Solid oak", price: "40" };
    expect(switchKind(typed, "SUBLET")).toMatchObject({ kind: "SUBLET", title: "Desk", body: "Solid oak", price: "40", area: "" });
  });
});
