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

/** Anything else: textbooks, a mini fridge, an hour of tutoring. */
@Entity
@Table(name = "item_details")
@DiscriminatorValue("ITEM")
@PrimaryKeyJoinColumn(name = "listing_id")
public class Item extends Listing {

    @Enumerated(EnumType.STRING) @Column(nullable = false, columnDefinition = "text") private ItemCategory category;
    @Enumerated(EnumType.STRING) @Column(nullable = false, columnDefinition = "text") private ItemCondition condition;

    protected Item() {}

    Item(Member owner, ListingDraft.ItemDraft d, Instant now) {
        super(owner, d.title(), d.body(), d.priceCents(), now);
        this.category = d.category();
        this.condition = d.condition();
    }

    @Override public Kind kind() { return Kind.ITEM; }

    @Override protected String kindSearchWords() {
        return category.searchWords();
    }

    public ItemCategory getCategory() { return category; }
    public ItemCondition getCondition() { return condition; }
}
