package edu.vt.hokiehub.listing;

import static org.assertj.core.api.Assertions.assertThat;

import edu.vt.hokiehub.config.TimeConfig;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;

/** Today is Thursday 27 November 2026, noon in Blacksburg. */
class ListingRulesTest {

    static final Instant NOW = Instant.parse("2026-11-27T17:00:00Z");
    static final LocalDate TODAY = LocalDate.of(2026, 11, 27);
    final ListingRules rules = new ListingRules(Clock.fixed(NOW, TimeConfig.CAMPUS));

    @Nested
    class Sublets {
        ListingDraft.SubletDraft sublet(LocalDate start, LocalDate end) {
            return new ListingDraft.SubletDraft("Spring sublet at Foxridge", "", 60000, "Foxridge", start, end, 1, true);
        }

        @Test
        void aSpringSemesterSubletIsFine() {
            assertThat(rules.check(sublet(LocalDate.of(2027, 1, 15), LocalDate.of(2027, 5, 15)))).isEmpty();
        }

        @Test
        void endMustBeAfterStart() {
            assertThat(rules.check(sublet(LocalDate.of(2027, 5, 1), LocalDate.of(2027, 1, 1)))).containsKey("endsOn");
            assertThat(rules.check(sublet(LocalDate.of(2027, 5, 1), LocalDate.of(2027, 5, 1)))).containsKey("endsOn");
        }

        @Test
        void aWeekendIsNotASublet() {
            assertThat(rules.check(sublet(TODAY.plusDays(1), TODAY.plusDays(8)))).containsKey("endsOn");
            assertThat(rules.check(sublet(TODAY.plusDays(1), TODAY.plusDays(15)))).isEmpty();
        }

        @Test
        void longerThanALeaseIsATypo() {
            assertThat(rules.check(sublet(TODAY, TODAY.plusDays(500)))).containsKey("endsOn");
        }

        @Test
        void aTakeoverThatAlreadyStartedRecentlyIsFine() {
            assertThat(rules.check(sublet(TODAY.minusDays(10), LocalDate.of(2027, 7, 31)))).isEmpty();
        }

        @Test
        void oneThatStartedLongAgoIsNot() {
            assertThat(rules.check(sublet(TODAY.minusDays(60), LocalDate.of(2027, 7, 31)))).containsKey("startsOn");
        }
    }

    @Nested
    class Tickets {
        ListingDraft.TicketDraft ticket(int price, int face, LocalDate on) {
            return new ListingDraft.TicketDraft("Student ticket vs Clemson", "", price, Sport.FOOTBALL, "Clemson", on, face);
        }

        @Test
        void atFaceValueIsFine() {
            assertThat(rules.check(ticket(2500, 2500, TODAY.plusDays(2)))).isEmpty();
        }

        @Test
        void belowFaceValueIsFine() {
            assertThat(rules.check(ticket(1000, 2500, TODAY))).isEmpty();
        }

        @Test
        void aboveFaceValueIsRefusedWithTheReason() {
            assertThat(rules.check(ticket(2501, 2500, TODAY.plusDays(2))))
                    .containsEntry("priceCents", "Virginia Tech does not allow student tickets to be sold above face value.");
        }

        @Test
        void aGameThatHappenedIsRefused() {
            assertThat(rules.check(ticket(2500, 2500, TODAY.minusDays(1)))).containsKey("gameOn");
        }
    }

    @Nested
    class Rides {
        ListingDraft.RideDraft ride(String from, String to, Instant at) {
            return new ListingDraft.RideDraft("Driving to NoVA", "", 2000, RideRole.OFFERING, from, to, at, 3);
        }

        @Test
        void aRideNextWeekIsFine() {
            assertThat(rules.check(ride("Blacksburg", "Tysons", NOW.plus(7, ChronoUnit.DAYS)))).isEmpty();
        }

        @Test
        void aRideThatLeftIsRefused() {
            assertThat(rules.check(ride("Blacksburg", "Tysons", NOW.minusSeconds(60)))).containsKey("departsAt");
            assertThat(rules.check(ride("Blacksburg", "Tysons", NOW))).containsKey("departsAt");
        }

        @Test
        void tooFarAheadIsRefused() {
            assertThat(rules.check(ride("Blacksburg", "Tysons", NOW.plus(200, ChronoUnit.DAYS)))).containsKey("departsAt");
        }

        @Test
        void goingNowhereIsRefused() {
            assertThat(rules.check(ride("Blacksburg", " blacksburg ", NOW.plus(1, ChronoUnit.DAYS)))).containsKey("destination");
        }
    }

    @Nested
    class Items {
        @Test
        void aServiceHasNoCondition() {
            var tutoring = new ListingDraft.ItemDraft("Calc 2 tutoring", "", 2500, ItemCategory.SERVICES, ItemCondition.GOOD);
            assertThat(rules.check(tutoring)).containsKey("condition");
        }

        @Test
        void aFridgeHasOne() {
            var fridge = new ListingDraft.ItemDraft("Mini fridge", "", 4000, ItemCategory.KITCHEN, ItemCondition.LIKE_NEW);
            assertThat(rules.check(fridge)).isEmpty();
        }
    }
}
