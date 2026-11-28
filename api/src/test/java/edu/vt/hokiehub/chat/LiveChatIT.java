package edu.vt.hokiehub.chat;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import edu.vt.hokiehub.support.Containers;
import edu.vt.hokiehub.support.TestTokens;
import java.lang.reflect.Type;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.BlockingQueue;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.LinkedBlockingQueue;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.context.annotation.Import;
import org.springframework.data.redis.connection.RedisConnectionFactory;
import org.springframework.data.redis.listener.ChannelTopic;
import org.springframework.data.redis.listener.RedisMessageListenerContainer;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.messaging.converter.JacksonJsonMessageConverter;
import org.springframework.messaging.simp.stomp.StompFrameHandler;
import org.springframework.messaging.simp.stomp.StompHeaders;
import org.springframework.messaging.simp.stomp.StompSession;
import org.springframework.messaging.simp.stomp.StompSessionHandlerAdapter;
import org.springframework.web.client.RestClient;
import org.springframework.web.socket.WebSocketHttpHeaders;
import org.springframework.web.socket.client.standard.StandardWebSocketClient;
import org.springframework.web.socket.messaging.WebSocketStompClient;

/**
 * Real sockets against a running server, real Postgres and real Redis: a message sent through the
 * REST API arrives on the other student's socket, having gone out through the Redis channel.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = "hokiehub.cors.allowed-origins=http://localhost:3100")
@Import({Containers.class, TestTokens.class})
class LiveChatIT {

    @LocalServerPort int port;
    @Autowired JdbcTemplate jdbc;
    @Autowired RedisConnectionFactory redisConnections;

    RestClient api;
    WebSocketStompClient stomp;
    String seller, buyer, stranger;
    String conversation;

    @BeforeEach
    void setUp() {
        jdbc.execute("truncate listings cascade");
        api = RestClient.create("http://localhost:" + port);
        stomp = new WebSocketStompClient(new StandardWebSocketClient());
        stomp.setMessageConverter(new JacksonJsonMessageConverter());
        seller = token("seller");
        buyer = token("buyer");
        stranger = token("stranger");
        for (String t : new String[] {seller, buyer, stranger}) {
            api.get().uri("/api/me").header("Authorization", "Bearer " + t).retrieve().toBodilessEntity();
        }
        String listing = (String) api.post().uri("/api/listings").header("Authorization", "Bearer " + seller)
                .contentType(MediaType.APPLICATION_JSON)
                .body("{\"kind\":\"ITEM\",\"title\":\"Desk lamp\",\"priceCents\":1500,\"category\":\"FURNITURE\",\"condition\":\"GOOD\"}")
                .retrieve().body(Map.class).get("id");
        conversation = (String) api.post().uri("/api/listings/" + listing + "/conversation")
                .header("Authorization", "Bearer " + buyer).retrieve().body(Map.class).get("id");
    }

    @AfterEach
    void tearDown() {
        stomp.stop();
    }

    static String token(String name) {
        UUID id = UUID.randomUUID();
        return TestTokens.member(id, name + id.toString().substring(0, 6) + "@vt.edu");
    }

    StompSession connect(String token) throws Exception {
        StompHeaders connect = new StompHeaders();
        if (token != null) connect.add("Authorization", "Bearer " + token);
        WebSocketHttpHeaders handshake = new WebSocketHttpHeaders();
        handshake.setOrigin("http://localhost:3100");
        return stomp.connectAsync("ws://localhost:" + port + "/ws", handshake, connect, new StompSessionHandlerAdapter() {})
                .get(5, TimeUnit.SECONDS);
    }

    BlockingQueue<Map<String, Object>> inbox(StompSession session) {
        BlockingQueue<Map<String, Object>> received = new LinkedBlockingQueue<>();
        session.subscribe("/user/queue/messages", new StompFrameHandler() {
            @Override
            public Type getPayloadType(StompHeaders headers) {
                return Map.class;
            }

            @Override
            @SuppressWarnings("unchecked")
            public void handleFrame(StompHeaders headers, Object payload) {
                received.add((Map<String, Object>) payload);
            }
        });
        return received;
    }

    void send(String token, String body) {
        api.post().uri("/api/conversations/" + conversation + "/messages").header("Authorization", "Bearer " + token)
                .contentType(MediaType.APPLICATION_JSON).body(Map.of("body", body)).retrieve().toBodilessEntity();
    }

    @Test
    void aMessageArrivesLiveOnTheOtherStudentsSocket() throws Exception {
        BlockingQueue<Map<String, Object>> sellerInbox = inbox(connect(seller));
        BlockingQueue<Map<String, Object>> buyerInbox = inbox(connect(buyer));
        Thread.sleep(300); // let both subscriptions register

        send(buyer, "Is the lamp still available?");

        Map<String, Object> got = sellerInbox.poll(5, TimeUnit.SECONDS);
        assertThat(got).isNotNull();
        assertThat(got.get("body")).isEqualTo("Is the lamp still available?");
        assertThat(got.get("conversationId")).isEqualTo(conversation);
        // The sender's own other devices get it too, so a second phone stays in step.
        assertThat(buyerInbox.poll(5, TimeUnit.SECONDS)).isNotNull();
    }

    /** Proves delivery goes through Redis, which is what lets several API instances share sockets. */
    @Test
    void everySavedMessageIsPublishedOnTheRedisChannel() throws Exception {
        BlockingQueue<String> published = new LinkedBlockingQueue<>();
        RedisMessageListenerContainer watcher = new RedisMessageListenerContainer();
        watcher.setConnectionFactory(redisConnections);
        watcher.addMessageListener((m, p) -> published.add(new String(m.getBody())), new ChannelTopic(LiveDelivery.CHANNEL));
        watcher.afterPropertiesSet();
        watcher.start();
        try {
            Thread.sleep(300);
            send(buyer, "through redis");
            String event = published.poll(5, TimeUnit.SECONDS);
            assertThat(event).contains("through redis").contains(conversation).contains("recipients");
        } finally {
            watcher.stop();
            watcher.destroy();
        }
    }

    @Test
    void someoneOutsideTheConversationHearsNothing() throws Exception {
        BlockingQueue<Map<String, Object>> strangerInbox = inbox(connect(stranger));
        Thread.sleep(300);
        send(buyer, "private");
        assertThat(strangerInbox.poll(1, TimeUnit.SECONDS)).isNull();
    }

    @Test
    void aSocketWithoutATokenIsRefused() {
        assertThatThrownBy(() -> connect(null)).isInstanceOf(ExecutionException.class);
    }

    @Test
    void aSocketWithAGmailTokenIsRefused() {
        String gmail = TestTokens.member(UUID.randomUUID(), "someone@gmail.com");
        assertThatThrownBy(() -> connect(gmail)).isInstanceOf(ExecutionException.class);
    }

    @Test
    void listeningToSomeoneElsesQueueIsRefused() throws Exception {
        StompSession session = connect(stranger);
        BlockingQueue<Map<String, Object>> sneaky = new LinkedBlockingQueue<>();
        session.subscribe("/queue/messages-user" + UUID.randomUUID(), new StompFrameHandler() {
            @Override
            public Type getPayloadType(StompHeaders headers) {
                return Map.class;
            }

            @Override
            @SuppressWarnings("unchecked")
            public void handleFrame(StompHeaders headers, Object payload) {
                sneaky.add((Map<String, Object>) payload);
            }
        });
        Thread.sleep(500);
        assertThat(session.isConnected()).isFalse();
    }
}
