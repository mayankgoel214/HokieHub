// A suggested Market listing from a photo (decision 17). The API has already tidied it to the
// listing rules; here it only meets the form, and never over what the student typed.

import { dollars } from "./format";
import type { ItemForm } from "./post";
import type { ItemDetails } from "./types";

/** Mirrors Draft in the API (api/src/main/java/edu/vt/hokiehub/draft/Draft.java). */
export type Draft = {
  title: string;
  category: ItemDetails["category"];
  condition: ItemDetails["condition"];
  body: string;
  priceLowCents: number;
  priceHighCents: number;
  priceReason: string;
};

/**
 * Title and description fill in only when empty. Category and condition are always set: they are
 * choices in plain sight, one tap to change. The price is left alone and offered separately.
 */
export function applyDraft<F extends ItemForm>(form: F, draft: Draft): { form: F; filled: string[] } {
  const filled: string[] = [];
  const next = { ...form, category: draft.category };
  if (!form.title.trim() && draft.title) {
    next.title = draft.title;
    filled.push("title");
  }
  filled.push("category");
  if (draft.category !== "SERVICES") {
    next.condition = draft.condition;
    filled.push("condition");
  }
  if (!form.body.trim() && draft.body) {
    next.body = draft.body;
    filled.push("description");
  }
  return { form: next, filled };
}

export function rangeLine(draft: Draft): string {
  if (draft.priceLowCents === draft.priceHighCents) return dollars(draft.priceLowCents);
  return `${dollars(draft.priceLowCents)} to ${dollars(draft.priceHighCents)}`;
}

/** The middle of the range as a round number a student would actually ask: nearest $5, or $1 under $10. */
export function priceToUse(draft: Draft): string {
  const middle = (draft.priceLowCents + draft.priceHighCents) / 200;
  const step = middle < 10 ? 1 : 5;
  return String(Math.round(middle / step) * step);
}
