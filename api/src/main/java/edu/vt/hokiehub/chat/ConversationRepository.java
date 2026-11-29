package edu.vt.hokiehub.chat;

import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

public interface ConversationRepository extends JpaRepository<Conversation, UUID> {

    @EntityGraph(attributePaths = {"listing", "asker", "owner"})
    Optional<Conversation> findByListingIdAndAskerId(UUID listingId, UUID askerId);

    @EntityGraph(attributePaths = {"listing", "asker", "owner"})
    @Query("select c from Conversation c where c.id = :id")
    Optional<Conversation> findFull(UUID id);

    /** Everything a member is in, newest activity first, with listing and both people in one join. */
    @EntityGraph(attributePaths = {"listing", "asker", "owner"})
    @Query("""
            select c from Conversation c
            where (c.asker.id = :memberId and c.owner.id not in :blocked)
               or (c.owner.id = :memberId and c.asker.id not in :blocked)
            order by coalesce(c.lastMessageAt, c.createdAt) desc
            """)
    List<Conversation> findForMember(UUID memberId, java.util.Collection<UUID> blocked, Pageable page);

    /** Race-safe start: two taps at once insert one row, and neither aborts its transaction. */
    @Modifying
    @Query(value = """
            insert into conversations (id, listing_id, asker_id, owner_id, created_at)
            values (:id, :listingId, :askerId, :ownerId, :now)
            on conflict (listing_id, asker_id) do nothing
            """, nativeQuery = true)
    int insertIfAbsent(UUID id, UUID listingId, UUID askerId, UUID ownerId, java.time.Instant now);
}
