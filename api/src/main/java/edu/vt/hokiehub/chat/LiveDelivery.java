package edu.vt.hokiehub.chat;

import java.nio.charset.StandardCharsets;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.data.redis.connection.RedisConnectionFactory;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.listener.ChannelTopic;
import org.springframework.data.redis.listener.RedisMessageListenerContainer;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.transaction.event.TransactionalEventListener;
import tools.jackson.databind.json.JsonMapper;

/**
 * Fan-out across API instances. A student's socket is held by one instance, but the message may
 * be saved by another, so every saved message is published to a Redis channel and every instance
 * delivers it to whichever of the two students it holds a socket for. Published only after the
 * transaction commits, so nobody sees a message that was rolled back.
 */
@Configuration
public class LiveDelivery {

    static final String CHANNEL = "hokiehub:messages";
    private static final Logger log = LoggerFactory.getLogger(LiveDelivery.class);

    private final StringRedisTemplate redis;
    private final SimpMessagingTemplate sockets;
    private final JsonMapper json;

    public LiveDelivery(StringRedisTemplate redis, SimpMessagingTemplate sockets, JsonMapper json) {
        this.redis = redis;
        this.sockets = sockets;
        this.json = json;
    }

    @TransactionalEventListener
    void publish(MessageSent sent) {
        try {
            redis.convertAndSend(CHANNEL, json.writeValueAsString(sent));
        } catch (RuntimeException e) {
            // Redis down: still deliver to sockets on this instance; the message itself is saved
            // and shows up on the next load either way.
            log.warn("Redis publish failed, delivering locally only", e);
            deliver(sent);
        }
    }

    void deliver(MessageSent sent) {
        for (UUID recipient : sent.recipients()) {
            sockets.convertAndSendToUser(recipient.toString(), "/queue/messages", sent.message());
        }
    }

    @Bean
    RedisMessageListenerContainer chatRelay(RedisConnectionFactory connections) {
        RedisMessageListenerContainer container = new RedisMessageListenerContainer();
        container.setConnectionFactory(connections);
        container.addMessageListener(
                (message, pattern) -> {
                    try {
                        deliver(json.readValue(new String(message.getBody(), StandardCharsets.UTF_8), MessageSent.class));
                    } catch (RuntimeException e) {
                        log.warn("Could not deliver a relayed message", e);
                    }
                },
                new ChannelTopic(CHANNEL));
        return container;
    }
}
