package edu.vt.hokiehub.listing;

import edu.vt.hokiehub.identity.Member;
import jakarta.persistence.Column;
import jakarta.persistence.DiscriminatorColumn;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.Id;
import jakarta.persistence.Inheritance;
import jakarta.persistence.InheritanceType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.OneToMany;
import jakarta.persistence.OrderBy;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

/**
 * The part every kind shares. JOINED inheritance keeps each kind's columns NOT NULL in its own
 * table, instead of one wide table where every sublet carries empty ride columns.
 */
@Entity
@Table(name = "listings")
@Inheritance(strategy = InheritanceType.JOINED)
@DiscriminatorColumn(name = "kind")
public abstract class Listing {

    @Id
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "owner_id")
    private Member owner;

    @Column(nullable = false, columnDefinition = "text")
    private String title;

    @Column(nullable = false, columnDefinition = "text")
    private String body;

    @Column(name = "price_cents", nullable = false)
    private int priceCents;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, columnDefinition = "text")
    private Status status = Status.OPEN;

    @Column(name = "search_words", nullable = false, columnDefinition = "text")
    private String searchWords;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    /** Set by three reports from different students (decision 13); held listings leave the feed. */
    @Column(name = "held_at", insertable = false, updatable = false) // only SafetyService sets it, in SQL
    private Instant heldAt;

    /** In the order the owner added them. Read only here: PhotoService writes them (decision 16). */
    @OneToMany(fetch = FetchType.LAZY)
    @JoinColumn(name = "listing_id", insertable = false, updatable = false)
    @OrderBy("position")
    private List<ListingPhoto> photos = new ArrayList<>();

    protected Listing() {}

    protected Listing(Member owner, String title, String body, int priceCents, Instant now) {
        this.id = UUID.randomUUID();
        this.owner = owner;
        this.title = title.strip();
        this.body = body == null ? "" : body.strip();
        this.priceCents = priceCents;
        this.createdAt = now;
        this.updatedAt = now;
    }

    public abstract Kind kind();

    /** Words from the kind's own fields that search should find. */
    protected abstract String kindSearchWords();

    /** Called before every save, so search never drifts from the details. */
    void refreshSearchWords() {
        this.searchWords = kindSearchWords();
    }

    void moveTo(Status target, Instant now) {
        this.status = target;
        this.updatedAt = now;
    }

    public boolean isOwnedBy(UUID memberId) {
        return owner.getId().equals(memberId);
    }

    public UUID getId() { return id; }
    public Member getOwner() { return owner; }
    public String getTitle() { return title; }
    public String getBody() { return body; }
    public int getPriceCents() { return priceCents; }
    public Status getStatus() { return status; }
    public Instant getCreatedAt() { return createdAt; }
    public boolean isHeld() { return heldAt != null; }
    public List<ListingPhoto> getPhotos() { return photos; }
}
