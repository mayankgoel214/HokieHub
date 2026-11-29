package edu.vt.hokiehub.chat;

import edu.vt.hokiehub.chat.ChatViews.ConversationView;
import edu.vt.hokiehub.chat.ChatViews.ListingRef;
import edu.vt.hokiehub.chat.ChatViews.MessageView;
import edu.vt.hokiehub.chat.ChatViews.Person;
import edu.vt.hokiehub.chat.ChatViews.Preview;
import edu.vt.hokiehub.chat.ChatViews.Thread;
import edu.vt.hokiehub.common.ApiProblems;
import edu.vt.hokiehub.common.RateLimiter;
import edu.vt.hokiehub.identity.Member;
import edu.vt.hokiehub.identity.MemberService;
import edu.vt.hokiehub.listing.Listing;
import edu.vt.hokiehub.listing.ListingRepository;
import edu.vt.hokiehub.listing.ListingService;
import edu.vt.hokiehub.safety.SafetyService;
import edu.vt.hokiehub.listing.Status;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.data.domain.PageRequest;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

@Service
public class ChatService {

    static final int THREAD_LIMIT = 200;
    /** Enough for a real back-and-forth, too few to message every sublet on the site. */
    static final int MESSAGES_PER_MINUTE = 20;
    static final int NEW_CONVERSATIONS_PER_HOUR = 30;
    static final int LIST_LIMIT = 100;
    /** The same words whoever blocked whom, so a blocked person is never told they were blocked. */
    static final String BLOCKED = "You can no longer message this person.";

    private final ConversationRepository conversations;
    private final MessageRepository messages;
    private final ListingRepository listings;
    private final MemberService members;
    private final RateLimiter limits;
    private final ApplicationEventPublisher events;
    private final TransactionTemplate tx;
    private final SafetyService safety;
    private final Clock clock;

    public ChatService(ConversationRepository conversations, MessageRepository messages, ListingRepository listings,
            MemberService members, RateLimiter limits, ApplicationEventPublisher events, TransactionTemplate tx,
            SafetyService safety, Clock clock) {
        this.conversations = conversations;
        this.messages = messages;
        this.listings = listings;
        this.members = members;
        this.limits = limits;
        this.events = events;
        this.tx = tx;
        this.safety = safety;
        this.clock = clock;
    }

    /** Opens the conversation about a listing, or returns the one that already exists. */
    @Transactional
    public ConversationView start(Jwt caller, UUID listingId) {
        Member asker = members.ensure(caller);
        Listing listing = listings.findById(listingId)
                .filter(l -> !l.isHeld() && !l.getOwner().isRestricted()) // held, or a paused owner: no new chats
                .orElseThrow(() -> ApiProblems.notFound("That listing"));
        var existing = conversations.findByListingIdAndAskerId(listingId, asker.getId());
        if (existing.isPresent()) {
            return view(existing.get(), asker.getId(), null);
        }
        if (asker.isRestricted()) {
            throw ApiProblems.forbidden(ListingService.PAUSED);
        }
        if (safety.blockedEitherWay(asker.getId(), listing.getOwner().getId())) {
            throw ApiProblems.forbidden(BLOCKED);
        }
        if (listing.isOwnedBy(asker.getId())) {
            throw ApiProblems.conflict("This is your own listing.");
        }
        if (listing.getStatus() == Status.CLOSED) {
            throw ApiProblems.conflict("This listing is closed.");
        }
        if (!limits.allow("conversation", asker.getId().toString(), NEW_CONVERSATIONS_PER_HOUR, Duration.ofHours(1))) {
            throw ApiProblems.tooFast("You have started a lot of conversations this hour. Try again later.");
        }
        conversations.insertIfAbsent(UUID.randomUUID(), listingId, asker.getId(), listing.getOwner().getId(), clock.instant());
        return view(conversations.findByListingIdAndAskerId(listingId, asker.getId()).orElseThrow(), asker.getId(), null);
    }

    /** Every conversation the caller is in, with the last message of each. Three statements in all. */
    @Transactional(readOnly = true)
    public List<ConversationView> mine(Jwt caller) {
        UUID me = UUID.fromString(caller.getSubject());
        // Left out in the query, not after it, so a list of 100 stays 100 (review finding).
        var blocked = new java.util.HashSet<>(safety.blockedBy(me));
        blocked.add(new UUID(0, 0)); // "not in ()" is not valid SQL; a nil id matches nobody
        List<Conversation> list = conversations.findForMember(me, blocked, PageRequest.of(0, LIST_LIMIT));
        if (list.isEmpty()) return List.of();
        Map<UUID, Message> last = messages.findLastOfEach(list.stream().map(Conversation::getId).toList()).stream()
                .collect(Collectors.toMap(Message::getConversationId, Function.identity()));
        return list.stream().map(c -> view(c, me, last.get(c.getId()))).toList();
    }

    @Transactional(readOnly = true)
    public boolean hasUnread(Jwt caller) {
        return conversations.hasUnread(UUID.fromString(caller.getSubject()));
    }

    /** A thread, oldest first, and marks it read for the caller. */
    @Transactional
    public Thread thread(Jwt caller, UUID conversationId) {
        UUID me = UUID.fromString(caller.getSubject());
        Conversation c = participant(conversationId, me);
        List<Message> latest = new ArrayList<>(messages.findLatest(conversationId, THREAD_LIMIT));
        Collections.reverse(latest);
        c.markRead(me, clock.instant());
        Message last = latest.isEmpty() ? null : latest.getLast();
        return new Thread(view(c, me, last), latest.stream().map(MessageView::of).toList());
    }

    /**
     * Not one transaction end to end: the rate check talks to Redis, and holding a database
     * connection while Redis is slow would drain the pool (review finding). Validate and limit
     * first, then a short transaction to save.
     */
    public MessageView send(Jwt caller, UUID conversationId, String text) {
        UUID me = UUID.fromString(caller.getSubject());
        String body = text == null ? "" : text.strip();
        if (body.isEmpty() || body.length() > 2000 || body.indexOf(0) >= 0) {
            throw ApiProblems.brokenRules(Map.of("body", "A message is 1 to 2,000 characters of text."));
        }
        if (!limits.allow("message", me.toString(), MESSAGES_PER_MINUTE, Duration.ofMinutes(1))) {
            throw ApiProblems.tooFast("You are sending messages very fast. Wait a minute and try again.");
        }
        return tx.execute(status -> {
            Conversation c = participant(conversationId, me);
            if (safety.blockedEitherWay(me, c.other(me).getId())) {
                throw ApiProblems.forbidden(BLOCKED);
            }
            Instant now = clock.instant();
            Message saved = messages.save(new Message(c.getId(), me, body, now));
            c.touched(now);
            c.markRead(me, now);
            MessageView view = MessageView.of(saved);
            events.publishEvent(new MessageSent(List.of(c.getAsker().getId(), c.getOwner().getId()), view));
            return view;
        });
    }

    /** Marks a thread read without loading it; the open chat calls this when a message arrives. */
    @Transactional
    public void markRead(Jwt caller, UUID conversationId) {
        UUID me = UUID.fromString(caller.getSubject());
        participant(conversationId, me).markRead(me, clock.instant());
    }

    /** Someone outside a conversation gets 404, not 403: they do not learn that it exists. */
    private Conversation participant(UUID conversationId, UUID me) {
        Conversation c = conversations.findFull(conversationId).orElseThrow(() -> ApiProblems.notFound("That conversation"));
        if (!c.includes(me)) {
            throw ApiProblems.notFound("That conversation");
        }
        return c;
    }

    private ConversationView view(Conversation c, UUID me, Message last) {
        Listing l = c.getListing();
        Member other = c.other(me);
        Preview preview = last == null ? null : new Preview(last.getBody(), last.getSentAt(), last.getSenderId().equals(me));
        Instant readAt = c.readAt(me);
        boolean unread = last != null && !last.getSenderId().equals(me) && (readAt == null || last.getSentAt().isAfter(readAt));
        return new ConversationView(
                c.getId(),
                new ListingRef(l.getId(), l.getTitle(), l.kind(), l.getStatus()),
                new Person(other.getId(), other.getDisplayName()),
                c.getAsker().getId().equals(me) ? "ASKER" : "OWNER",
                preview,
                unread,
                c.getCreatedAt());
    }
}
