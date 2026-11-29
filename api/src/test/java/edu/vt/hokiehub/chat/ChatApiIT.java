package edu.vt.hokiehub.chat;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import edu.vt.hokiehub.support.ApiIT;
import edu.vt.hokiehub.support.TestTokens;
import jakarta.persistence.EntityManagerFactory;
import java.util.UUID;
import org.hibernate.SessionFactory;
import org.hibernate.stat.Statistics;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

@ApiIT
@TestPropertySource(properties = "spring.jpa.properties.hibernate.generate_statistics=true")
class ChatApiIT {

    @Autowired MockMvc mvc;
    @Autowired JdbcTemplate jdbc;
    @Autowired StringRedisTemplate redis;
    @Autowired EntityManagerFactory emf;

    String seller, buyer, stranger;
    UUID buyerId;
    String listingId;

    @BeforeEach
    void setUp() throws Exception {
        jdbc.execute("truncate listings cascade");
        redis.getConnectionFactory().getConnection().serverCommands().flushAll();
        seller = token("seller");
        buyerId = UUID.randomUUID();
        buyer = TestTokens.member(buyerId, "buyer" + buyerId.toString().substring(0, 6) + "@vt.edu");
        stranger = token("stranger");
        for (String t : new String[] {seller, buyer, stranger}) {
            mvc.perform(get("/api/me").header("Authorization", "Bearer " + t)).andExpect(status().isOk());
        }
        listingId = JsonPath.read(mvc.perform(post("/api/listings").header("Authorization", "Bearer " + seller)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"kind\":\"ITEM\",\"title\":\"Mini fridge\",\"priceCents\":4000,\"category\":\"KITCHEN\",\"condition\":\"GOOD\"}"))
                .andReturn().getResponse().getContentAsString(), "$.id");
    }

    static String token(String name) {
        UUID id = UUID.randomUUID();
        return TestTokens.member(id, name + id.toString().substring(0, 6) + "@vt.edu");
    }

    ResultActions as(String token, org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder req) throws Exception {
        return mvc.perform(req.header("Authorization", "Bearer " + token));
    }

    String start(String token) throws Exception {
        return JsonPath.read(as(token, post("/api/listings/" + listingId + "/conversation")).andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString(), "$.id");
    }

    ResultActions say(String token, String conversation, String body) throws Exception {
        return as(token, post("/api/conversations/" + conversation + "/messages")
                .contentType(MediaType.APPLICATION_JSON).content("{\"body\":\"" + body + "\"}"));
    }

    /** The Chats tab's dot: one cheap yes or no, true only for someone else's message I have not opened. */
    @Test
    void theChatsTabDotLightsForTheirMessageAndClearsOnOpening() throws Exception {
        as(buyer, get("/api/conversations/unread")).andExpect(jsonPath("$.unread").value(false));
        String c = start(buyer);
        say(buyer, c, "Still available?").andExpect(status().isCreated());
        as(buyer, get("/api/conversations/unread")).andExpect(jsonPath("$.unread").value(false)); // my own message
        as(seller, get("/api/conversations/unread")).andExpect(jsonPath("$.unread").value(true));

        as(seller, get("/api/conversations/" + c)).andExpect(status().isOk());
        as(seller, get("/api/conversations/unread")).andExpect(jsonPath("$.unread").value(false));
        as(stranger, get("/api/conversations/unread")).andExpect(jsonPath("$.unread").value(false));
    }

    @Test
    void aBlockedPersonsMessagesDoNotLightTheDot() throws Exception {
        String c = start(buyer);
        say(buyer, c, "Hello?").andExpect(status().isCreated());
        as(seller, put("/api/members/" + buyerId + "/block")).andExpect(status().isNoContent());
        as(seller, get("/api/conversations/unread")).andExpect(jsonPath("$.unread").value(false));
    }

    @Test
    void askingTwiceIsTheSameConversation() throws Exception {
        assertThat(start(buyer)).isEqualTo(start(buyer));
    }

    @Test
    void anOwnerCannotMessageThemselves() throws Exception {
        as(seller, post("/api/listings/" + listingId + "/conversation")).andExpect(status().isConflict());
    }

    @Test
    void nobodyCanStartAboutAClosedListing() throws Exception {
        as(seller, patch("/api/listings/" + listingId + "/status").contentType(MediaType.APPLICATION_JSON).content("{\"status\":\"CLOSED\"}"))
                .andExpect(status().isOk());
        as(buyer, post("/api/listings/" + listingId + "/conversation")).andExpect(status().isConflict());
    }

    @Test
    void bothSidesSeeTheThreadInOrderAndUnreadClearsOnOpening() throws Exception {
        String c = start(buyer);
        say(buyer, c, "Is it still available?").andExpect(status().isCreated());
        say(seller, c, "Yes, come by Pritchard after 5").andExpect(status().isCreated());

        as(buyer, get("/api/conversations")).andExpect(jsonPath("$[0].unread").value(true))
                .andExpect(jsonPath("$[0].other.displayName").exists())
                .andExpect(jsonPath("$[0].lastMessage.body").value("Yes, come by Pritchard after 5"))
                .andExpect(jsonPath("$[0].lastMessage.mine").value(false))
                .andExpect(jsonPath("$[0].role").value("ASKER"));
        as(buyer, get("/api/conversations/" + c))
                .andExpect(jsonPath("$.messages[0].body").value("Is it still available?"))
                .andExpect(jsonPath("$.messages[1].body").value("Yes, come by Pritchard after 5"));
        as(buyer, get("/api/conversations")).andExpect(jsonPath("$[0].unread").value(false));
        as(seller, get("/api/conversations")).andExpect(jsonPath("$[0].role").value("OWNER"));
    }

    @Test
    void aStrangerCannotReadOrWriteAndDoesNotLearnItExists() throws Exception {
        String c = start(buyer);
        say(buyer, c, "hello");
        as(stranger, get("/api/conversations/" + c)).andExpect(status().isNotFound());
        say(stranger, c, "let me in").andExpect(status().isNotFound());
        as(stranger, get("/api/conversations")).andExpect(jsonPath("$.length()").value(0));
    }

    @Test
    void theDatabaseRefusesAMessageFromSomeoneOutsideTheConversation() throws Exception {
        String c = start(buyer);
        UUID outsider = jdbc.queryForObject("select id from members where email like 'stranger%' limit 1", UUID.class);
        assertThatThrownBy(() -> jdbc.update("insert into messages (id, conversation_id, sender_id, body) values (gen_random_uuid(), ?::uuid, ?, 'x')", c, outsider))
                .hasMessageContaining("sender is not in this conversation");
    }

    @Test
    void emptyAndOverlongMessagesAreRefused() throws Exception {
        String c = start(buyer);
        say(buyer, c, "   ").andExpect(status().isUnprocessableContent()).andExpect(jsonPath("$.errors.body").exists());
        say(buyer, c, "x".repeat(2001)).andExpect(status().isUnprocessableContent());
    }

    @Test
    void theTwentyFirstMessageInAMinuteIsRefused() throws Exception {
        String c = start(buyer);
        for (int i = 0; i < ChatService.MESSAGES_PER_MINUTE; i++) {
            say(buyer, c, "msg " + i).andExpect(status().isCreated());
        }
        say(buyer, c, "one too many").andExpect(status().isTooManyRequests());
        say(seller, c, "the other side is not slowed down").andExpect(status().isCreated());
    }

    /** Last messages come from one DISTINCT ON query, not one per conversation. */
    @Test
    void theChatListCostsThreeStatementsWhateverItsLength() throws Exception {
        for (int i = 0; i < 6; i++) {
            String other = token("asker" + i);
            mvc.perform(get("/api/me").header("Authorization", "Bearer " + other));
            say(other, start(other), "hi " + i);
        }
        Statistics stats = emf.unwrap(SessionFactory.class).getStatistics();
        stats.clear();
        as(seller, get("/api/conversations")).andExpect(jsonPath("$.length()").value(6));
        assertThat(stats.getPrepareStatementCount()).isLessThanOrEqualTo(2);
    }

    @Test
    void chatsNeedAToken() throws Exception {
        mvc.perform(get("/api/conversations")).andExpect(status().isUnauthorized());
    }

    @Test
    void aNullByteIsRefusedNotA500() throws Exception {
        String c = start(buyer);
        say(buyer, c, "hi\\u0000there").andExpect(status().isUnprocessableContent());
    }

    @Test
    void markingReadClearsUnreadWithoutLoadingTheThread() throws Exception {
        String c = start(buyer);
        say(seller, c, "still available");
        as(buyer, get("/api/conversations")).andExpect(jsonPath("$[0].unread").value(true));
        as(buyer, post("/api/conversations/" + c + "/read")).andExpect(status().isNoContent());
        as(buyer, get("/api/conversations")).andExpect(jsonPath("$[0].unread").value(false));
        as(stranger, post("/api/conversations/" + c + "/read")).andExpect(status().isNotFound());
    }

    @Test
    void startingTwiceAtOnceMakesOneConversation() throws Exception {
        var pool = java.util.concurrent.Executors.newFixedThreadPool(4);
        try {
            var ids = new java.util.concurrent.ConcurrentLinkedQueue<String>();
            var tasks = new java.util.ArrayList<java.util.concurrent.Callable<Void>>();
            for (int i = 0; i < 4; i++) tasks.add(() -> { ids.add(start(buyer)); return null; });
            for (var f : pool.invokeAll(tasks)) f.get();
            assertThat(ids).hasSize(4);
            assertThat(new java.util.HashSet<>(ids)).hasSize(1);
        } finally {
            pool.shutdown();
        }
    }
}
