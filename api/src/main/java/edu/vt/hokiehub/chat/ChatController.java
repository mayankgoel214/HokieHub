package edu.vt.hokiehub.chat;

import edu.vt.hokiehub.chat.ChatViews.ConversationView;
import edu.vt.hokiehub.chat.ChatViews.MessageView;
import edu.vt.hokiehub.chat.ChatViews.Thread;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** Every chat endpoint needs a member token (SecurityConfig: only /api/public/** is open). */
@RestController
public class ChatController {

    private final ChatService chats;

    public ChatController(ChatService chats) {
        this.chats = chats;
    }

    @PostMapping("/api/listings/{listingId}/conversation")
    public ConversationView start(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID listingId) {
        return chats.start(jwt, listingId);
    }

    @GetMapping("/api/conversations")
    public List<ConversationView> mine(@AuthenticationPrincipal Jwt jwt) {
        return chats.mine(jwt);
    }

    public record Unread(boolean unread) {}

    /** A literal path, so Spring matches it before /{id}. */
    @GetMapping("/api/conversations/unread")
    public Unread unread(@AuthenticationPrincipal Jwt jwt) {
        return new Unread(chats.hasUnread(jwt));
    }

    @GetMapping("/api/conversations/{id}")
    public Thread thread(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id) {
        return chats.thread(jwt, id);
    }

    @PostMapping("/api/conversations/{id}/read")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void read(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id) {
        chats.markRead(jwt, id);
    }

    public record NewMessage(String body) {}

    @PostMapping("/api/conversations/{id}/messages")
    @ResponseStatus(HttpStatus.CREATED)
    public MessageView send(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id, @RequestBody NewMessage message) {
        return chats.send(jwt, id, message.body());
    }
}
