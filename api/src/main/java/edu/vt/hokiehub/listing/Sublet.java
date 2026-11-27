package edu.vt.hokiehub.listing;

import edu.vt.hokiehub.identity.Member;
import jakarta.persistence.Column;
import jakarta.persistence.DiscriminatorValue;
import jakarta.persistence.Entity;
import jakarta.persistence.PrimaryKeyJoinColumn;
import jakarta.persistence.Table;
import java.time.Instant;
import java.time.LocalDate;

/** A room or lease to take over. Price is rent per month. Area, never a street address. */
@Entity
@Table(name = "sublet_details")
@DiscriminatorValue("SUBLET")
@PrimaryKeyJoinColumn(name = "listing_id")
public class Sublet extends Listing {

    @Column(nullable = false, columnDefinition = "text") private String area;
    @Column(name = "starts_on", nullable = false) private LocalDate startsOn;
    @Column(name = "ends_on", nullable = false) private LocalDate endsOn;
    @Column(nullable = false) private short bedrooms;
    @Column(nullable = false) private boolean furnished;

    protected Sublet() {}

    Sublet(Member owner, ListingDraft.SubletDraft d, Instant now) {
        super(owner, d.title(), d.body(), d.priceCents(), now);
        this.area = d.area().strip();
        this.startsOn = d.startsOn();
        this.endsOn = d.endsOn();
        this.bedrooms = d.bedrooms().shortValue();
        this.furnished = d.furnished();
    }

    @Override public Kind kind() { return Kind.SUBLET; }

    @Override protected String kindSearchWords() {
        return "sublet sublease lease room apartment housing " + area + (furnished ? " furnished" : "");
    }

    public String getArea() { return area; }
    public LocalDate getStartsOn() { return startsOn; }
    public LocalDate getEndsOn() { return endsOn; }
    public int getBedrooms() { return bedrooms; }
    public boolean isFurnished() { return furnished; }
}
