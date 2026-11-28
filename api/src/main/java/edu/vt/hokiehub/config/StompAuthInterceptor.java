package edu.vt.hokiehub.config;

import java.security.Principal;
import org.springframework.messaging.Message;
import org.springframework.messaging.MessageChannel;
import org.springframework.messaging.MessageDeliveryException;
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
 */
class StompAuthInterceptor implements ChannelInterceptor {

    static final String INBOX = "/user/queue/messages";

    private final JwtDecoder decoder;

    StompAuthInterceptor(JwtDecoder decoder) {
        this.decoder = decoder;
    }

    record Member(String getName) implements Principal {}

    @Override
    public Message<?> preSend(Message<?> message, MessageChannel channel) {
        StompHeaderAccessor stomp = MessageHeaderAccessor.getAccessor(message, StompHeaderAccessor.class);
        if (stomp == null || stomp.getCommand() == null) {
            return message;
        }
        StompCommand command = stomp.getCommand();
        switch (command) {
            case CONNECT, STOMP -> {
                String header = stomp.getFirstNativeHeader("Authorization");
                if (header == null || !header.startsWith("Bearer ")) {
                    throw new MessageDeliveryException("Sign in with a confirmed @vt.edu address.");
                }
                try {
                    Jwt jwt = decoder.decode(header.substring("Bearer ".length()));
                    stomp.setUser(new Member(jwt.getSubject()));
                } catch (JwtException e) {
                    throw new MessageDeliveryException("Sign in with a confirmed @vt.edu address.");
                }
            }
            case SUBSCRIBE -> {
                if (stomp.getUser() == null || !INBOX.equals(stomp.getDestination())) {
                    throw new MessageDeliveryException("You can only listen to your own messages.");
                }
            }
            case SEND -> throw new MessageDeliveryException("Send messages through the API.");
            default -> { }
        }
        return message;
    }
}
