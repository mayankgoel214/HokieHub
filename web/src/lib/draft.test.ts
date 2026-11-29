import { describe, expect, it } from "vitest";
import { applyDraft, priceToUse, rangeLine, type Draft } from "./draft";
import { blank, type ItemForm } from "./post";

const item = (patch: Partial<ItemForm> = {}): ItemForm => ({ ...(blank("ITEM") as { kind: "ITEM" } & ItemForm), ...patch });

const fridge: Draft = {
  title: "Mini fridge, 3.1 cu ft", category: "KITCHEN", condition: "GOOD", body: "Black compact fridge with a small freezer shelf.",
  priceLowCents: 4000, priceHighCents: 6000, priceReason: "Used ones sell for about half of retail.",
};

describe("filling the form from a draft", () => {
  it("fills an empty form and says what it filled", () => {
    const { form, filled } = applyDraft(item(), fridge);
    expect(form.title).toBe("Mini fridge, 3.1 cu ft");
    expect(form.body).toBe("Black compact fridge with a small freezer shelf.");
    expect(form.category).toBe("KITCHEN");
    expect(form.condition).toBe("GOOD");
    expect(filled).toEqual(["title", "category", "condition", "description"]);
  });

  it("never overwrites what the student already typed", () => {
    const { form, filled } = applyDraft(item({ title: "My fridge", body: "Pickup at Pritchard." }), fridge);
    expect(form.title).toBe("My fridge");
    expect(form.body).toBe("Pickup at Pritchard.");
    expect(filled).toEqual(["category", "condition"]);
  });

  it("treats a title of only spaces as empty", () => {
    expect(applyDraft(item({ title: "   " }), fridge).form.title).toBe("Mini fridge, 3.1 cu ft");
  });

  it("never fills the price: that is the student's call", () => {
    expect(applyDraft(item({ price: "" }), fridge).form.price).toBe("");
    expect(applyDraft(item({ price: "45" }), fridge).form.price).toBe("45");
  });

  it("leaves an empty description out of the list", () => {
    expect(applyDraft(item(), { ...fridge, body: "" }).filled).toEqual(["title", "category", "condition"]);
  });

  it("a service keeps its condition hidden and does not claim to have set one", () => {
    const { form, filled } = applyDraft(item(), { ...fridge, title: "Calc 2 tutoring", category: "SERVICES", condition: "NOT_APPLICABLE" });
    expect(form.category).toBe("SERVICES");
    expect(filled).not.toContain("condition");
  });
});

describe("the price suggestion", () => {
  it("reads as a range", () => {
    expect(rangeLine(fridge)).toBe("$40 to $60");
    expect(rangeLine({ ...fridge, priceLowCents: 2500, priceHighCents: 2500 })).toBe("$25");
    expect(rangeLine({ ...fridge, priceLowCents: 0, priceHighCents: 0 })).toBe("Free");
  });

  it.each([
    [4000, 6000, "50"],
    [4000, 5500, "50"], // midpoint 47.50, to the nearest $5
    [500, 900, "7"], // under $10, to the nearest dollar
    [0, 0, "0"],
    [120000, 150000, "1350"],
  ])("offers one number to use for %i to %i", (low, high, use) => {
    expect(priceToUse({ ...fridge, priceLowCents: low, priceHighCents: high })).toBe(use);
  });
});
