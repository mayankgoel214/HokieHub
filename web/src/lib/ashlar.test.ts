import { describe, expect, it } from "vitest";
import { ashlar } from "./ashlar";

describe("ashlar", () => {
  it("draws the same wall for the same listing", () => {
    expect(ashlar("listing-1", 200, 250)).toEqual(ashlar("listing-1", 200, 250));
  });

  it("draws different walls for different listings", () => {
    expect(ashlar("listing-1", 200, 250)).not.toEqual(ashlar("listing-2", 200, 250));
  });

  it.each(["a", "b", "c", "4f0c-uuid", "x".repeat(40)])("fills the frame with no block outside it (%s)", (seed) => {
    const blocks = ashlar(seed, 173, 216);
    expect(blocks.length).toBeGreaterThan(3);
    for (const b of blocks) {
      expect(b.x).toBeGreaterThanOrEqual(0);
      expect(b.y).toBeGreaterThanOrEqual(0);
      expect(b.x + b.w).toBeLessThanOrEqual(173);
      expect(b.y + b.h).toBeLessThanOrEqual(216);
    }
    const right = Math.max(...blocks.map((b) => b.x + b.w));
    const bottom = Math.max(...blocks.map((b) => b.y + b.h));
    expect(right).toBeGreaterThan(173 - 4);
    expect(bottom).toBeGreaterThan(216 - 4);
  });

  it("never leaves a sliver of a block", () => {
    for (const seed of ["s1", "s2", "s3", "s4", "s5"]) {
      for (const b of ashlar(seed, 173, 216)) {
        expect(b.w).toBeGreaterThanOrEqual(173 * 0.1);
        expect(b.h).toBeGreaterThanOrEqual(216 * 0.08);
      }
    }
  });
});
