import { describe, expect, it } from "vitest";
import { controls, ended, shelve } from "./my-listings";
import type { Listing, Status } from "./types";

const base = { title: "t", body: "", priceCents: 100, held: false, photos: [], createdAt: "2026-11-01T00:00:00Z", owner: { id: "o", displayName: "A B.", verifiedVt: true, memberSince: "2026-01-01T00:00:00Z" } };
const item = (status: Status, extra: Partial<Listing> = {}): Listing =>
  ({ ...base, id: status, kind: "ITEM", status, details: { category: "KITCHEN", condition: "GOOD" }, ...extra }) as Listing;
const ride = (departsAt: string): Listing =>
  ({ ...base, id: "r", kind: "RIDE", status: "OPEN", details: { role: "OFFERING", origin: "Blacksburg", destination: "Tysons", departsAt, seats: 3 } }) as Listing;

describe("controls", () => {
  it("offers pending and the kind's own word for closing on an open listing", () => {
    expect(controls(item("OPEN")).map((c) => c.label)).toEqual(["Mark pending", "Mark sold"]);
    expect(controls(ride("2026-12-20T15:00:00Z")).at(-1)?.label).toBe("Mark full");
  });

  it("puts a pending listing back on the feed", () => {
    expect(controls(item("PENDING")).map((c) => c.to)).toEqual(["OPEN", "CLOSED"]);
  });

  it("offers nothing on a closed listing, because closing is final", () => {
    expect(controls(item("CLOSED"))).toEqual([]);
  });

  it("asks for a second tap only before closing", () => {
    expect(controls(item("OPEN")).map((c) => c.confirm)).toEqual([false, true]);
  });
});

describe("ended", () => {
  const now = new Date("2026-11-28T12:00:00Z");
  it("knows a ride has left and a game has been played", () => {
    expect(ended(ride("2026-11-28T11:00:00Z"), now)).toBe(true);
    expect(ended(ride("2026-11-28T13:00:00Z"), now)).toBe(false);
    expect(ended({ ...ride("x"), kind: "TICKET", details: { sport: "FOOTBALL", opponent: "UVA", gameOn: "2026-11-27", faceValueCents: 100 } } as Listing, now)).toBe(true);
  });

  it("uses the Blacksburg date, so a game tonight is not over at 8pm when UTC is already tomorrow", () => {
    const evening = new Date("2026-11-29T01:00:00Z"); // 8pm on 28 Nov in Blacksburg
    const tonight = { ...ride("x"), kind: "TICKET", details: { sport: "FOOTBALL", opponent: "UVA", gameOn: "2026-11-28", faceValueCents: 100 } } as Listing;
    expect(ended(tonight, evening)).toBe(false);
  });

  it("never calls a market item ended", () => {
    expect(ended(item("OPEN"), now)).toBe(false);
  });
});

describe("shelve", () => {
  it("splits live listings from closed ones, keeping order", () => {
    const { live, closed } = shelve([item("CLOSED"), item("OPEN"), item("PENDING")]);
    expect(live.map((l) => l.status)).toEqual(["OPEN", "PENDING"]);
    expect(closed.map((l) => l.status)).toEqual(["CLOSED"]);
  });
});
