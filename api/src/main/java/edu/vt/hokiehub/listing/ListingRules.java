package edu.vt.hokiehub.listing;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.util.LinkedHashMap;
import java.util.Map;
import org.springframework.stereotype.Component;

/**
 * The rules from the research that need more than one field or today's date. Each returns a
 * message a student can act on, keyed by the field to fix.
 */
@Component
public class ListingRules {

    /** A sublet is a lease takeover, not a weekend stay. */
    static final int MIN_SUBLET_DAYS = 14;
    /** Leases at VT run a year; anything longer is not a sublet. */
    static final int MAX_SUBLET_DAYS = 400;
    /** A ride posted for next semester is noise in the feed. */
    static final Duration MAX_RIDE_LEAD = Duration.ofDays(120);

    private final Clock clock;

    public ListingRules(Clock clock) {
        this.clock = clock;
    }

    public Map<String, String> check(ListingDraft draft) {
        Map<String, String> errors = new LinkedHashMap<>();
        LocalDate today = LocalDate.now(clock);
        switch (draft) {
            case ListingDraft.SubletDraft s -> {
                if (s.startsOn().isBefore(today.minusDays(31))) {
                    errors.put("startsOn", "This sublet started more than a month ago.");
                }
                long days = s.endsOn().toEpochDay() - s.startsOn().toEpochDay();
                if (days <= 0) {
                    errors.put("endsOn", "The end date has to be after the start date.");
                } else if (days < MIN_SUBLET_DAYS) {
                    errors.put("endsOn", "A sublet needs to be at least two weeks long.");
                } else if (days > MAX_SUBLET_DAYS) {
                    errors.put("endsOn", "That is longer than a lease. Check the end date.");
                } else if (s.endsOn().isBefore(today)) {
                    errors.put("endsOn", "This sublet has already ended.");
                }
            }
            case ListingDraft.TicketDraft t -> {
                if (t.gameOn().isBefore(today)) {
                    errors.put("gameOn", "This game has already happened.");
                }
                if (t.priceCents() > t.faceValueCents()) {
                    errors.put("priceCents", "Virginia Tech does not allow student tickets to be sold above face value.");
                }
            }
            case ListingDraft.RideDraft r -> {
                Instant now = clock.instant();
                if (!r.departsAt().isAfter(now)) {
                    errors.put("departsAt", "The departure time has passed.");
                } else if (r.departsAt().isAfter(now.plus(MAX_RIDE_LEAD))) {
                    errors.put("departsAt", "Rides can be posted up to four months ahead.");
                }
                if (r.origin().strip().equalsIgnoreCase(r.destination().strip())) {
                    errors.put("destination", "Where you are going has to differ from where you leave.");
                }
            }
            case ListingDraft.ItemDraft i -> {
                if (i.category() == ItemCategory.SERVICES && i.condition() != ItemCondition.NOT_APPLICABLE) {
                    errors.put("condition", "A service has no condition.");
                }
            }
        }
        return errors;
    }
}
