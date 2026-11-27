package edu.vt.hokiehub.listing;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class StatusTest {

    @Test
    void openCanBeHeldOrClosed() {
        assertThat(Status.OPEN.next()).containsExactlyInAnyOrder(Status.PENDING, Status.CLOSED);
    }

    @Test
    void aHeldListingCanFallThroughAndReopen() {
        assertThat(Status.PENDING.canMoveTo(Status.OPEN)).isTrue();
        assertThat(Status.PENDING.canMoveTo(Status.CLOSED)).isTrue();
    }

    @Test
    void closedIsFinal() {
        for (Status s : Status.values()) {
            assertThat(Status.CLOSED.canMoveTo(s)).isFalse();
        }
    }

    @Test
    void nothingMovesToItself() {
        for (Status s : Status.values()) {
            assertThat(s.canMoveTo(s)).isFalse();
        }
    }
}
