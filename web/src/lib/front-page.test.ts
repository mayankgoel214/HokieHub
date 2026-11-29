import { describe, expect, it } from "vitest";
import { frontPage } from "./front-page";
import type { Listing } from "./types";

const now = new Date("2026-11-27T17:00:00Z").getTime();
const owner = { id: "o", displayName: "Jane D.", verifiedVt: true, memberSince: "2025-08-20T12:00:00Z" };
const ride = (id: string, departsAt: string): Listing => ({
  id, title: id, body: "", priceCents: 2000, status: "OPEN", held: false, photos: [], createdAt: "2026-11-27T10:00:00Z", owner,
  kind: "RIDE", details: { role: "OFFERING", origin: "Blacksburg", destination: "Tysons", departsAt, seats: 3 },
});
const item = (id: string, createdAt: string): Listing => ({
  id, title: id, body: "", priceCents: 4000, status: "OPEN", held: false, photos: [], createdAt, owner,
  kind: "ITEM", details: { category: "KITCHEN", condition: "GOOD" },
});

describe("front page", () => {
  it("shows the three soonest rides in the next two weeks, soonest first", () => {
    const rides = [
      ride("next-week", "2026-12-04T17:00:00Z"),
      ride("tomorrow", "2026-11-28T17:00:00Z"),
      ride("in-a-month", "2026-12-27T17:00:00Z"),
      ride("already-left", "2026-11-27T16:00:00Z"),
      ride("in-3-days", "2026-11-30T17:00:00Z"),
      ride("in-10-days", "2026-12-07T17:00:00Z"),
    ];
    expect(frontPage([], rides, now).soon.map((r) => r.id)).toEqual(["tomorrow", "in-3-days", "next-week"]);
  });

  it("keeps rides out of the card grid", () => {
    const { rest } = frontPage([ride("r", "2026-11-28T17:00:00Z"), item("fridge", "2026-11-27T12:00:00Z")], [], now);
    expect(rest.map((l) => l.id)).toEqual(["fridge"]);
  });

  it("only says Fresh today when the newest is from the last day", () => {
    expect(frontPage([item("a", "2026-11-27T12:00:00Z")], [], now).fresh).toBe(true);
    expect(frontPage([item("a", "2026-11-25T12:00:00Z")], [], now).fresh).toBe(false);
  });
});
