package edu.vt.hokiehub.config;

import java.security.Principal;
import java.time.Clock;
import java.time.Instant;
import java.util.EnumSet;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.messaging.Message;
import org.springframework.messaging.MessageChannel;
import org.springframework.messaging.MessageDeliveryException;
import org.springframework.messaging.simp.SimpMessageHeaderAccessor;
import org.springframework.messaging.simp.SimpMessageType;
import org.springframework.messaging.simp.stomp.StompCommand;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.messaging.support.ChannelInterceptor;
import org.springframework.messaging.support.MessageHeaderAccessor;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.JwtException;

/**
 * The same token rules as the REST API, applied to the socket. A browser cannot send headers on
 * the WebSocket handshake, so the token rides in the STOMP CONNECT frame and is checked here.
 *
 * <p>Inbound, only the commands a listener needs are allowed. Refusing just SEND was not enough:
 * a client MESSAGE frame is routed the same way and let a member push a forged message onto
 * someone else's screen (security review, 28 Nov 2026). Outbound, nothing is delivered to a
 * socket whose sign-in has expired; the browser reconnects with a fresh token.
 */
class StompAuthInterceptor {

    static final String INBOX = "/user/queue/messages";
    private static final Set<StompCommand> ALLOWED =
            EnumSet.of(StompCommand.CONNECT, StompCommand.STOMP, StompCommand.SUBSCRIBE, StompCommand.UNSUBSCRIBE, StompCommand.DISCONNECT);

    private final JwtDecoder decoder;
    private final Clock clock;
    /** Socket session id to the moment its token expires. */
    private final Map<String, Instant> expiries = new ConcurrentHashMap<>();

    StompAuthInterceptor(JwtDecoder decoder, Clock clock) {
        this.decoder = decoder;
        this.clock = clock;
    }

    record Member(String getName) implements Principal {}

    final ChannelInterceptor inbound = new ChannelInterceptor() {
        @Override
        public Message<?> preSend(Message<?> message, MessageChannel channel) {
            StompHeaderAccessor stomp = MessageHeaderAccessor.getAccessor(message, StompHeaderAccessor.class);
            if (stomp == null) {
                return message;
            }
            StompCommand command = stomp.getCommand();
            if (command == null) {
                return message; // heartbeats
            }
            if (!ALLOWED.contains(command)) {
                throw new MessageDeliveryException("This socket only delivers your messages. Send through the API.");
            }
            switch (command) {
                case CONNECT, STOMP -> {
                    String header = stomp.getFirstNativeHeader("Authorization");
                    if (header == null || !header.startsWith("Bearer ")) {
                        throw new MessageDeliveryException("Sign in with a confirmed @vt.edu address.");
                    }
                    try {
                        Jwt jwt = decoder.decode(header.substring("Bearer ".length()));
                        stomp.setUser(new Member(jwt.getSubject()));
                        if (jwt.getExpiresAt() != null && stomp.getSessionId() != null) {
                            expiries.put(stomp.getSessionId(), jwt.getExpiresAt());
                        }
                    } catch (JwtException e) {
                        throw new MessageDeliveryException("Sign in with a confirmed @vt.edu address.");
                    }
                }
                case SUBSCRIBE -> {
                    if (stomp.getUser() == null || !INBOX.equals(stomp.getDestination())) {
                        throw new MessageDeliveryException("You can only listen to your own messages.");
                    }
                }
                case DISCONNECT -> {
                    if (stomp.getSessionId() != null) expiries.remove(stomp.getSessionId());
                }
                default -> { }
            }
            return message;
        }
    };

    final ChannelInterceptor outbound = new ChannelInterceptor() {
        @Override
        public Message<?> preSend(Message<?> message, MessageChannel channel) {
            // Broker output carries generic simp headers, not STOMP ones, until it is encoded.
            SimpMessageHeaderAccessor simp = MessageHeaderAccessor.getAccessor(message, SimpMessageHeaderAccessor.class);
            if (simp == null || simp.getMessageType() != SimpMessageType.MESSAGE || simp.getSessionId() == null) {
                return message;
            }
            Instant expires = expiries.get(simp.getSessionId());
            if (expires != null && !clock.instant().isBefore(expires)) {
                return null; // drop: this socket's sign-in has run out
            }
            return message;
        }
    };
}
