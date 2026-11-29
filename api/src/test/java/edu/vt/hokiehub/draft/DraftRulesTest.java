package edu.vt.hokiehub.draft;

import static org.assertj.core.api.Assertions.assertThat;

import edu.vt.hokiehub.listing.ItemCategory;
import edu.vt.hokiehub.listing.ItemCondition;
import org.junit.jupiter.api.Test;

/** Decision 17: the model's answer is a suggestion, tidied to HokieHub's own rules before a student sees it. */
class DraftRulesTest {

    static Suggestion fridge() {
        return new Suggestion(true, "Mini fridge, 3.1 cu ft", ItemCategory.KITCHEN, ItemCondition.GOOD,
                "Black compact fridge with a small freezer shelf.", 40, 60, "Used ones sell for about half of retail.");
    }

    static Suggestion with(String title, ItemCategory category, ItemCondition condition, String description, int low, int high) {
        return new Suggestion(true, title, category, condition, description, low, high, "Because.");
    }

    @Test
    void aGoodAnswerBecomesADraftInCents() {
        Draft d = DraftRules.tidy(fridge()).orElseThrow();
        assertThat(d.title()).isEqualTo("Mini fridge, 3.1 cu ft");
        assertThat(d.category()).isEqualTo(ItemCategory.KITCHEN);
        assertThat(d.condition()).isEqualTo(ItemCondition.GOOD);
        assertThat(d.priceLowCents()).isEqualTo(4000);
        assertThat(d.priceHighCents()).isEqualTo(6000);
        assertThat(d.priceReason()).isEqualTo("Used ones sell for about half of retail.");
    }

    @Test
    void somethingNotForSaleGivesNoDraft() {
        Suggestion person = new Suggestion(false, "", ItemCategory.OTHER, ItemCondition.GOOD, "", 0, 0, "");
        assertThat(DraftRules.tidy(person)).isEmpty();
    }

    @Test
    void aTitleTooShortToUseGivesNoDraft() {
        assertThat(DraftRules.tidy(with("  a ", ItemCategory.OTHER, ItemCondition.GOOD, "", 1, 2))).isEmpty();
        assertThat(DraftRules.tidy(with(null, ItemCategory.OTHER, ItemCondition.GOOD, "", 1, 2))).isEmpty();
    }

    @Test
    void aLongTitleIsCutAtAWordToNinetyCharacters() {
        String longTitle = "IKEA MALM six drawer dresser in white with all the original hardware and the wall anchor kit still in the box";
        Draft d = DraftRules.tidy(with(longTitle, ItemCategory.FURNITURE, ItemCondition.GOOD, "", 50, 80)).orElseThrow();
        assertThat(d.title().length()).isLessThanOrEqualTo(90);
        assertThat(longTitle).startsWith(d.title());
        assertThat(d.title()).doesNotEndWith(" ");
        assertThat(longTitle.charAt(d.title().length())).isEqualTo(' ');
    }

    @Test
    void newlinesAndRunsOfSpacesInATitleBecomeOneSpace() {
        Draft d = DraftRules.tidy(with("Desk\n  lamp\t\tLED", ItemCategory.FURNITURE, ItemCondition.GOOD, "", 5, 10)).orElseThrow();
        assertThat(d.title()).isEqualTo("Desk lamp LED");
    }

    @Test
    void pricesAreClampedAndPutInOrder() {
        Draft swapped = DraftRules.tidy(with("Road bike", ItemCategory.BIKES, ItemCondition.GOOD, "", 300, 150)).orElseThrow();
        assertThat(swapped.priceLowCents()).isEqualTo(15000);
        assertThat(swapped.priceHighCents()).isEqualTo(30000);

        Draft wild = DraftRules.tidy(with("Road bike", ItemCategory.BIKES, ItemCondition.GOOD, "", -20, 5_000_000)).orElseThrow();
        assertThat(wild.priceLowCents()).isEqualTo(0);
        assertThat(wild.priceHighCents()).isEqualTo(1_000_000); // $10,000, the listing limit
    }

    @Test
    void aServiceNeverGetsACondition() {
        Draft d = DraftRules.tidy(with("Calc 2 tutoring", ItemCategory.SERVICES, ItemCondition.LIKE_NEW, "", 20, 30)).orElseThrow();
        assertThat(d.condition()).isEqualTo(ItemCondition.NOT_APPLICABLE);
    }

    @Test
    void aThingAlwaysGetsACondition() {
        Draft d = DraftRules.tidy(with("Desk chair", ItemCategory.FURNITURE, ItemCondition.NOT_APPLICABLE, "", 20, 30)).orElseThrow();
        assertThat(d.condition()).isEqualTo(ItemCondition.GOOD);
        Draft none = DraftRules.tidy(with("Desk chair", null, null, "", 20, 30)).orElseThrow();
        assertThat(none.category()).isEqualTo(ItemCategory.OTHER);
        assertThat(none.condition()).isEqualTo(ItemCondition.GOOD);
    }

    /** A sticker on the item or a note in the photo could carry someone's number. Contact happens in chat. */
    @Test
    void phoneNumbersAndEmailsAreTakenOutOfTheDescription() {
        Draft d = DraftRules.tidy(with("Microwave", ItemCategory.KITCHEN, ItemCondition.GOOD,
                "Works fine. Text 540-555-0134 or (540) 555 0199 or mail hokie42@vt.edu. 1000 watts.", 20, 30)).orElseThrow();
        assertThat(d.body()).isEqualTo("Works fine. 1000 watts."); // the whole sentence goes, not just the number
    }

    @Test
    void aSentenceWithoutContactsIsKeptWhole() {
        Draft d = DraftRules.tidy(with("Mini fridge", ItemCategory.KITCHEN, ItemCondition.GOOD,
                "Compact 3.1 cu ft fridge. Call 540-555-0134! Freezer shelf works.", 40, 60)).orElseThrow();
        assertThat(d.body()).isEqualTo("Compact 3.1 cu ft fridge. Freezer shelf works.");
    }

    /** Review finding: numbers that are not phone numbers must not take their sentence with them. */
    @Test
    void isbnsYearsSizesAndModelNumbersStay() {
        String text = "ISBN 978-0-13-468599-1. Fits 2019-2023 models. Sizes 8 10 12 14. Model 1234-5678.";
        Draft d = DraftRules.tidy(with("Textbook", ItemCategory.TEXTBOOKS, ItemCondition.GOOD, text, 20, 30)).orElseThrow();
        assertThat(d.body()).isEqualTo(text);
    }

    @Test
    void handlesAndLinksAreTakenOutToo() {
        Draft d = DraftRules.tidy(with("Lamp", ItemCategory.FURNITURE, ItemCondition.GOOD,
                "Works. Venmo @jdoe-42 to hold it. See www.example.com/lamp for specs. Bulb included.", 5, 10)).orElseThrow();
        assertThat(d.body()).isEqualTo("Works. Bulb included.");
    }

    /** A sticker reading "Text 540-555-0123" could end up in the title or the reason, not only the description. */
    @Test
    void contactsAreTakenOutOfTheTitleAndReason() {
        Draft d = DraftRules.tidy(new Suggestion(true, "Desk, text 540-555-0123", ItemCategory.FURNITURE, ItemCondition.GOOD, "",
                20, 30, "Cheap because moving, call (540) 555-0199.")).orElseThrow();
        assertThat(d.title()).doesNotContain("555");
        assertThat(d.title()).startsWith("Desk");
        assertThat(d.priceReason()).doesNotContain("555");
    }

    @Test
    void theDescriptionAndReasonAreKeptShort() {
        String essay = "word ".repeat(400);
        Draft d = DraftRules.tidy(new Suggestion(true, "Lamp", ItemCategory.FURNITURE, ItemCondition.GOOD, essay, 5, 10, essay)).orElseThrow();
        assertThat(d.body().length()).isLessThanOrEqualTo(DraftRules.MAX_BODY);
        assertThat(d.priceReason().length()).isLessThanOrEqualTo(DraftRules.MAX_REASON);
    }

    @Test
    void nullBytesAndBlanksAreHandled() {
        Draft d = DraftRules.tidy(new Suggestion(true, "Lamp\u0000", ItemCategory.FURNITURE, ItemCondition.GOOD, null, 5, 10, null)).orElseThrow();
        assertThat(d.title()).isEqualTo("Lamp");
        assertThat(d.body()).isEmpty();
        assertThat(d.priceReason()).isEmpty();
    }
}
