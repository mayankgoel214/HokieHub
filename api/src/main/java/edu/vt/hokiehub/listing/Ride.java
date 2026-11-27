package edu.vt.hokiehub.listing;

import edu.vt.hokiehub.identity.Member;
import jakarta.persistence.Column;
import jakarta.persistence.DiscriminatorValue;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.PrimaryKeyJoinColumn;
import jakarta.persistence.Table;
import java.time.Instant;

/** A seat offered or wanted. Price is the cost share per seat. */
@Entity
@Table(name = "ride_details")
@DiscriminatorValue("RIDE")
@PrimaryKeyJoinColumn(name = "listing_id")
public class Ride extends Listing {

    @Enumerated(EnumType.STRING) @Column(nullable = false, columnDefinition = "text") private RideRole role;
    @Column(nullable = false, columnDefinition = "text") private String origin;
    @Column(nullable = false, columnDefinition = "text") private String destination;
    @Column(name = "departs_at", nullable = false) private Instant departsAt;
    @Column(nullable = false) private short seats;

    protected Ride() {}

    Ride(Member owner, ListingDraft.RideDraft d, Instant now) {
        super(owner, d.title(), d.body(), d.priceCents(), now);
        this.role = d.role();
        this.origin = d.origin().strip();
        this.destination = d.destination().strip();
        this.departsAt = d.departsAt();
        this.seats = d.seats().shortValue();
    }

    @Override public Kind kind() { return Kind.RIDE; }

    @Override protected String kindSearchWords() {
        return "ride rides carpool trip " + origin + " " + destination;
    }

    public RideRole getRole() { return role; }
    public String getOrigin() { return origin; }
    public String getDestination() { return destination; }
    public Instant getDepartsAt() { return departsAt; }
    public int getSeats() { return seats; }
}
