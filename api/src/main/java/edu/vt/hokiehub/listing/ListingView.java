package edu.vt.hokiehub.listing;

import edu.vt.hokiehub.photo.PhotoStore;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

/** What the API returns. The owner's email is never exposed, only their name. */
public record ListingView(
        UUID id,
        Kind kind,
        String title,
        String body,
        int priceCents,
        Status status,
        boolean held,
        Instant createdAt,
        Owner owner,
        Details details,
        List<Photo> photos) {

    /** width and height let a page reserve the space before the photo arrives, so nothing jumps. */
    public record Photo(UUID id, String url, int width, int height) {}

    /** memberSince lets a student judge a stranger: a week-old account selling a sublet is a warning sign. */
    public record Owner(UUID id, String displayName, boolean verifiedVt, Instant memberSince) {}

    public sealed interface Details {}
    public record SubletDetails(String area, LocalDate startsOn, LocalDate endsOn, int bedrooms, boolean furnished) implements Details {}
    public record TicketDetails(Sport sport, String opponent, LocalDate gameOn, int faceValueCents) implements Details {}
    public record RideDetails(RideRole role, String origin, String destination, Instant departsAt, int seats) implements Details {}
    public record ItemDetails(ItemCategory category, ItemCondition condition) implements Details {}

    static ListingView of(Listing l, PhotoStore store) {
        Details details = switch (l) {
            case Sublet s -> new SubletDetails(s.getArea(), s.getStartsOn(), s.getEndsOn(), s.getBedrooms(), s.isFurnished());
            case Ticket t -> new TicketDetails(t.getSport(), t.getOpponent(), t.getGameOn(), t.getFaceValueCents());
            case Ride r -> new RideDetails(r.getRole(), r.getOrigin(), r.getDestination(), r.getDepartsAt(), r.getSeats());
            case Item i -> new ItemDetails(i.getCategory(), i.getCondition());
            default -> throw new IllegalStateException("Unknown listing kind " + l.getClass());
        };
        // Every member passed VtMemberTokenValidator, so every owner is a verified VT address.
        Owner owner = new Owner(l.getOwner().getId(), l.getOwner().getDisplayName(), true, l.getOwner().getJoinedAt());
        return new ListingView(l.getId(), l.kind(), l.getTitle(), l.getBody(), l.getPriceCents(),
                l.getStatus(), l.isHeld(), l.getCreatedAt(), owner, details,
                l.getPhotos().stream().map(p -> new Photo(p.getId(), store.urlOf(p.getObjectKey()), p.getWidth(), p.getHeight())).toList());
    }
}
