package edu.vt.hokiehub.chat;

import java.util.Collection;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface MessageRepository extends JpaRepository<Message, UUID> {

    /** The newest messages of a thread, newest first (the caller reverses them for display). */
    @Query(value = """
            select * from messages where conversation_id = :conversationId
            order by sent_at desc, id desc limit :limit
            """, nativeQuery = true)
    List<Message> findLatest(UUID conversationId, int limit);

    /** The last message of each conversation, in one statement for the whole chat list. */
    @Query(value = """
            select distinct on (conversation_id) * from messages
            where conversation_id in (:conversationIds)
            order by conversation_id, sent_at desc, id desc
            """, nativeQuery = true)
    List<Message> findLastOfEach(Collection<UUID> conversationIds);
}
