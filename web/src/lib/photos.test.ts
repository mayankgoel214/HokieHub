import { describe, expect, it } from "vitest";
import { MAX_PHOTOS, fitWithin, pickable, roomLeft } from "./photos";

describe("fitWithin", () => {
  it("shrinks the long side to the limit and keeps the shape", () => {
    expect(fitWithin(4032, 3024, 1600)).toEqual({ width: 1600, height: 1200 });
    expect(fitWithin(3024, 4032, 1600)).toEqual({ width: 1200, height: 1600 });
  });

  it("never enlarges a small photo", () => {
    expect(fitWithin(900, 700, 1600)).toEqual({ width: 900, height: 700 });
  });
});

describe("pickable", () => {
  const file = (type: string, size = 1000) => ({ type, size, name: "x" });

  it("takes photos a phone camera makes, including iPhone HEIC", () => {
    expect(pickable(file("image/jpeg"))).toBe(true);
    expect(pickable(file("image/heic"))).toBe(true);
    expect(pickable(file("image/png"))).toBe(true);
  });

  it("turns away other files and enormous ones before any work", () => {
    expect(pickable(file("application/pdf"))).toBe(false);
    expect(pickable(file("image/svg+xml"))).toBe(false);
    expect(pickable(file("image/jpeg", 40 * 1024 * 1024))).toBe(false);
  });
});

describe("roomLeft", () => {
  it("counts what is already there, so a listing never passes the limit", () => {
    expect(roomLeft(0)).toBe(MAX_PHOTOS);
    expect(roomLeft(4)).toBe(2);
    expect(roomLeft(9)).toBe(0);
  });
});
