package edu.vt.hokiehub.draft;

import edu.vt.hokiehub.listing.ItemCategory;
import edu.vt.hokiehub.listing.ItemCondition;

/** A suggested Market listing, already within HokieHub's rules. The student edits it before posting. */
public record Draft(String title, ItemCategory category, ItemCondition condition, String body,
        int priceLowCents, int priceHighCents, String priceReason) {}
