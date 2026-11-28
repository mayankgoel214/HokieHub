package edu.vt.hokiehub.chat;

import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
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
            where c.asker.id = :memberId or c.owner.id = :memberId
            order by coalesce(c.lastMessageAt, c.createdAt) desc
            """)
    List<Conversation> findForMember(UUID memberId);
}
