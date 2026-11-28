package edu.vt.hokiehub.chat;

import edu.vt.hokiehub.listing.Kind;
import edu.vt.hokiehub.listing.Status;
import java.time.Instant;
import java.util.UUID;

/** What the API returns about chats. Emails never appear; people are names. */
public final class ChatViews {

    private ChatViews() {}

    public record ListingRef(UUID id, String title, Kind kind, Status status) {}

    public record Person(UUID id, String displayName) {}

    public record Preview(String body, Instant sentAt, boolean mine) {}

    /** role is ASKER when the viewer asked about the listing, OWNER when they posted it. */
    public record ConversationView(UUID id, ListingRef listing, Person other, String role, Preview lastMessage, boolean unread, Instant createdAt) {}

    public record MessageView(UUID id, UUID conversationId, UUID senderId, String body, Instant sentAt) {
        static MessageView of(Message m) {
            return new MessageView(m.getId(), m.getConversationId(), m.getSenderId(), m.getBody(), m.getSentAt());
        }
    }

    public record Thread(ConversationView conversation, java.util.List<MessageView> messages) {}
}
