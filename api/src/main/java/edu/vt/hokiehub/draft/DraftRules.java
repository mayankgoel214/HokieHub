package edu.vt.hokiehub.draft;

import edu.vt.hokiehub.listing.ItemCategory;
import edu.vt.hokiehub.listing.ItemCondition;
import edu.vt.hokiehub.listing.ListingDraft;
import java.util.List;
import java.util.Optional;
import java.util.regex.Pattern;

/**
 * The model's answer is tidied to the same limits a student's own listing has (decision 17), and
 * contact details are taken out: they belong in chat, and a photo could show someone else's.
 */
final class DraftRules {

    static final int MAX_TITLE = 90;
    static final int MAX_BODY = 600;
    static final int MAX_REASON = 200;
    static final int MAX_DOLLARS = 10_000; // the Market price limit, $10,000

    private static final Pattern EMAIL = Pattern.compile("[\\w.+-]+@[\\w-]+(\\.[\\w-]+)+");
    /**
     * A US phone number's shape (3, 3 and 4 digits), standing alone. Not an ISBN, a year range,
     * a list of sizes or a model number, which all appear in honest descriptions (review finding).
     */
    private static final Pattern PHONE = Pattern.compile("(?<![\\d-])(\\+?1[\\s.-]?)?\\(?\\d{3}\\)?[\\s.-]?\\d{3}[\\s.-]?\\d{4}(?![\\d-])");
    /** Venmo, Instagram and similar handles. */
    private static final Pattern HANDLE = Pattern.compile("(?<![\\w.])@[A-Za-z0-9_][\\w.-]+");
    private static final Pattern LINK = Pattern.compile("(?i)\\b(https?://|www\\.)\\S+");
    private static final List<Pattern> CONTACTS = List.of(EMAIL, PHONE, HANDLE, LINK);

    private DraftRules() {}

    static Optional<Draft> tidy(Suggestion s) {
        if (s == null || !s.sellable()) {
            return Optional.empty();
        }
        String title = cut(stripContacts(oneLine(s.title())), MAX_TITLE);
        if (title.length() < 3) {
            return Optional.empty();
        }
        ItemCategory category = s.category() == null ? ItemCategory.OTHER : s.category();
        ItemCondition condition = category == ItemCategory.SERVICES ? ItemCondition.NOT_APPLICABLE
                : s.condition() == null || s.condition() == ItemCondition.NOT_APPLICABLE ? ItemCondition.GOOD
                : s.condition();
        int low = clamp(Math.min(s.lowDollars(), s.highDollars()));
        int high = clamp(Math.max(s.lowDollars(), s.highDollars()));
        return Optional.of(new Draft(title, category, condition, cut(withoutContacts(oneLine(s.description())), MAX_BODY),
                low * 100, high * 100, cut(stripContacts(oneLine(s.priceReason())), MAX_REASON)));
    }

    private static int clamp(int dollars) {
        return Math.max(0, Math.min(MAX_DOLLARS, dollars));
    }

    private static String oneLine(String s) {
        String clean = ListingDraft.clean(s);
        return clean == null ? "" : clean.replaceAll("\\s+", " ");
    }

    /** Drops each sentence that holds an email or phone number, so no "Call ." is left behind. */
    private static String withoutContacts(String s) {
        return String.join(" ", SENTENCE_END.splitAsStream(s).filter(sentence -> !hasContact(sentence)).toList()).strip();
    }

    private static final Pattern SENTENCE_END = Pattern.compile("(?<=[.!?])\\s+");

    private static boolean hasContact(String sentence) {
        return CONTACTS.stream().anyMatch(p -> p.matcher(sentence).find());
    }

    /** For a title or reason, where dropping the whole line would lose the point: only the contact goes. */
    private static String stripContacts(String s) {
        String out = s;
        for (Pattern p : CONTACTS) {
            out = p.matcher(out).replaceAll("");
        }
        return out.replaceAll("\\s+", " ").replaceAll("\\s+([.,!?])", "$1").replaceAll("[\\s,(]+$", "").strip();
    }

    /** Cut at the last space that fits, so a word is never split. */
    private static String cut(String s, int max) {
        if (s.length() <= max) {
            return s;
        }
        int space = s.lastIndexOf(' ', max);
        return (space > max / 2 ? s.substring(0, space) : s.substring(0, max)).strip();
    }
}
