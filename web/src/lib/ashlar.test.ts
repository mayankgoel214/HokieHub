import { describe, expect, it } from "vitest";
import { ashlar } from "./ashlar";

describe("ashlar", () => {
  it("draws the same wall for the same listing", () => {
    expect(ashlar("listing-1", 200, 250)).toEqual(ashlar("listing-1", 200, 250));
  });

  it("draws different walls for different listings", () => {
    expect(ashlar("listing-1", 200, 250).stones).not.toEqual(ashlar("listing-2", 200, 250).stones);
  });

  it.each(["a", "b", "c", "4f0c-uuid", "x".repeat(40)])("covers the whole frame edge to edge (%s)", (seed) => {
    const { stones } = ashlar(seed, 173, 168);
    expect(Math.min(...stones.map((s) => s.x))).toBeLessThanOrEqual(1);
    expect(Math.min(...stones.map((s) => s.y))).toBeLessThanOrEqual(1);
    expect(Math.max(...stones.map((s) => s.x + s.w))).toBeGreaterThanOrEqual(173 - 4);
    expect(Math.max(...stones.map((s) => s.y + s.h))).toBeGreaterThanOrEqual(168 - 4);
  });

  it("lays small stones on a card and big ones on a hero", () => {
    const card = ashlar("same", 173, 168).stones.length;
    const hero = ashlar("same", 173, 168, 1.6).stones.length;
    expect(card).toBeGreaterThan(30);
    expect(hero).toBeLessThan(card);
  });

  it("uses all three palettes across many listings", () => {
    const palettes = new Set(Array.from({ length: 60 }, (_, i) => ashlar(`id-${i}`, 50, 50).palette));
    expect(palettes).toEqual(new Set(["base", "pink", "dark"]));
  });
});
