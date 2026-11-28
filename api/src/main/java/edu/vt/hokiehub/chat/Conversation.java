package edu.vt.hokiehub.chat;

import edu.vt.hokiehub.identity.Member;
import edu.vt.hokiehub.listing.Listing;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;

/** A student asking about one listing, and the student who posted it. */
@Entity
@Table(name = "conversations")
public class Conversation {

    @Id
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "listing_id")
    private Listing listing;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "asker_id")
    private Member asker;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "owner_id")
    private Member owner;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    @Column(name = "last_message_at")
    private Instant lastMessageAt;

    @Column(name = "asker_read_at")
    private Instant askerReadAt;

    @Column(name = "owner_read_at")
    private Instant ownerReadAt;

    protected Conversation() {}

    Conversation(Listing listing, Member asker, Instant now) {
        this.id = UUID.randomUUID();
        this.listing = listing;
        this.asker = asker;
        this.owner = listing.getOwner();
        this.createdAt = now;
    }

    public boolean includes(UUID memberId) {
        return asker.getId().equals(memberId) || owner.getId().equals(memberId);
    }

    public Member other(UUID memberId) {
        return asker.getId().equals(memberId) ? owner : asker;
    }

    Instant readAt(UUID memberId) {
        return asker.getId().equals(memberId) ? askerReadAt : ownerReadAt;
    }

    void markRead(UUID memberId, Instant now) {
        if (asker.getId().equals(memberId)) askerReadAt = now;
        else ownerReadAt = now;
    }

    void touched(Instant now) {
        this.lastMessageAt = now;
    }

    public UUID getId() { return id; }
    public Listing getListing() { return listing; }
    public Member getAsker() { return asker; }
    public Member getOwner() { return owner; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getLastMessageAt() { return lastMessageAt; }
}
