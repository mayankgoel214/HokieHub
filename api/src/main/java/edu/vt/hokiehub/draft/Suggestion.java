package edu.vt.hokiehub.draft;

import com.fasterxml.jackson.annotation.JsonPropertyDescription;
import edu.vt.hokiehub.listing.ItemCategory;
import edu.vt.hokiehub.listing.ItemCondition;

/**
 * The shape Gemini must answer in (decisions 17, 18). GeminiDrafter turns this record into the JSON schema
 * sent as structured output, so the category and condition can only be one of HokieHub's own.
 * Dollars, not cents: whole numbers are what the model reasons in best.
 */
public record Suggestion(
        @JsonPropertyDescription("False when the photo does not show one thing a student could sell, for example a person, a pet, a screenshot of text, or a dark or blurry scene. When false, use empty strings, OTHER, GOOD and 0 for the rest.")
        boolean sellable,
        @JsonPropertyDescription("What a student would type to search for it: the kind of thing, then brand, model or size if visible. At most 80 characters. No price, no emojis.")
        String title,
        @JsonPropertyDescription("SERVICES only for a service such as tutoring; KITCHEN includes mini fridges, microwaves and dorm appliances; GAME_DAY is tailgate and team gear; OTHER when nothing else fits.")
        ItemCategory category,
        @JsonPropertyDescription("Judged only from what is visible. GOOD when unsure. NOT_APPLICABLE only for a service.")
        ItemCondition condition,
        @JsonPropertyDescription("One or two plain sentences on what is visible and what a buyer would want to know. No phone numbers, emails, addresses or names.")
        String description,
        @JsonPropertyDescription("Low end of a fair price in whole US dollars, used, between students in a college town.")
        int lowDollars,
        @JsonPropertyDescription("High end of that price in whole US dollars.")
        int highDollars,
        @JsonPropertyDescription("One short sentence on why that range, for example how it compares to buying new.")
        String priceReason) {}
