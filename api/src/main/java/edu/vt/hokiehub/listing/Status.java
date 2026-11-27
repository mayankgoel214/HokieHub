package edu.vt.hokiehub.listing;

import java.util.EnumSet;
import java.util.Set;

/**
 * OPEN: anyone can ask. PENDING: the owner is talking to someone and holding it.
 * CLOSED: taken, sold or withdrawn. Closed is final so a listing that was taken never reappears
 * in the feed by accident; the owner posts a new one instead.
 */
public enum Status {
    OPEN, PENDING, CLOSED;

    public Set<Status> next() {
        return switch (this) {
            case OPEN -> EnumSet.of(PENDING, CLOSED);
            case PENDING -> EnumSet.of(OPEN, CLOSED);
            case CLOSED -> EnumSet.noneOf(Status.class);
        };
    }

    public boolean canMoveTo(Status target) {
        return next().contains(target);
    }
}
