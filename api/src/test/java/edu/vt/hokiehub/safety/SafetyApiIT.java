package edu.vt.hokiehub.safety;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import edu.vt.hokiehub.support.ApiIT;
import edu.vt.hokiehub.support.TestTokens;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

/** Decision 13: report and block, with thresholds that act without a moderator. */
@ApiIT
class SafetyApiIT {

    @Autowired MockMvc mvc;
    @Autowired JdbcTemplate jdbc;
    @Autowired StringRedisTemplate redis;

    record Student(UUID id, String token) {}

    Student seller, buyer, a, b, c;
    String listing;

    @BeforeEach
    void setUp() throws Exception {
        jdbc.execute("truncate listings, reports, blocks cascade");
        redis.getConnectionFactory().getConnection().serverCommands().flushAll();
        seller = student("seller");
        buyer = student("buyer");
        a = student("a");
        b = student("b");
        c = student("c");
        listing = newListing(seller, "Spring sublet at The Edge");
    }

    Student student(String name) throws Exception {
        UUID id = UUID.randomUUID();
        String token = TestTokens.member(id, name + id.toString().substring(0, 6) + "@vt.edu");
        mvc.perform(get("/api/me").header("Authorization", "Bearer " + token)).andExpect(status().isOk());
        return new Student(id, token);
    }

    ResultActions as(Student s, MockHttpServletRequestBuilder req) throws Exception {
        return mvc.perform(req.header("Authorization", "Bearer " + s.token()));
    }

    ResultActions postListing(Student s, String title) throws Exception {
        return as(s, post("/api/listings").contentType(MediaType.APPLICATION_JSON)
                .content("{\"kind\":\"ITEM\",\"title\":\"" + title + "\",\"priceCents\":4000,\"category\":\"KITCHEN\",\"condition\":\"GOOD\"}"));
    }

    String newListing(Student s, String title) throws Exception {
        return JsonPath.read(postListing(s, title).andExpect(status().isCreated()).andReturn().getResponse().getContentAsString(), "$.id");
    }

    ResultActions reportListing(Student s, String reason) throws Exception {
        return as(s, post("/api/listings/" + listing + "/report").contentType(MediaType.APPLICATION_JSON)
                .content("{\"reason\":\"" + reason + "\",\"note\":\"asked for a deposit before a tour\"}"));
    }

    ResultActions reportMember(Student s, Student target) throws Exception {
        return as(s, post("/api/members/" + target.id() + "/report").contentType(MediaType.APPLICATION_JSON)
                .content("{\"reason\":\"SCAM\"}"));
    }

    String startChat(Student s) throws Exception {
        return JsonPath.read(as(s, post("/api/listings/" + listing + "/conversation")).andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString(), "$.id");
    }

    ResultActions say(Student s, String conversation, String body) throws Exception {
        return as(s, post("/api/conversations/" + conversation + "/messages").contentType(MediaType.APPLICATION_JSON)
                .content("{\"body\":\"" + body + "\"}"));
    }

    // Reporting a listing

    @Test
    void aStudentReportsAListingOnce() throws Exception {
        reportListing(a, "FAKE_SUBLET").andExpect(status().isCreated());
        reportListing(a, "SCAM").andExpect(status().isConflict());
    }

    @Test
    void nobodyReportsTheirOwnListing() throws Exception {
        reportListing(seller, "SCAM").andExpect(status().isConflict());
    }

    @Test
    void twoReportsLeaveAListingUpThreeHoldIt() throws Exception {
        reportListing(a, "FAKE_SUBLET");
        reportListing(b, "SCAM");
        mvc.perform(get("/api/public/listings")).andExpect(jsonPath("$.length()").value(1));

        reportListing(c, "SCAM").andExpect(status().isCreated());
        mvc.perform(get("/api/public/listings")).andExpect(jsonPath("$.length()").value(0));
        mvc.perform(get("/api/public/listings/" + listing)).andExpect(status().isNotFound());
        // The owner still sees it in their own listings, marked as held.
        as(seller, get("/api/listings/mine")).andExpect(jsonPath("$[0].held").value(true));
    }

    @Test
    void aHeldListingCannotStartNewChats() throws Exception {
        reportListing(a, "SCAM");
        reportListing(b, "SCAM");
        reportListing(c, "SCAM");
        as(buyer, post("/api/listings/" + listing + "/conversation")).andExpect(status().isNotFound());
    }

    @Test
    void aReasonFromTheListAndAShortNoteAreRequired() throws Exception {
        reportListing(a, "BECAUSE").andExpect(status().isUnprocessableContent());
        as(a, post("/api/listings/" + listing + "/report").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"reason\":\"OTHER\",\"note\":\"" + "x".repeat(501) + "\"}"))
                .andExpect(status().isUnprocessableContent());
    }

    @Test
    void theEleventhReportInADayIsRefused() throws Exception {
        for (int i = 0; i < 10; i++) {
            listing = newListing(seller, "Item " + i);
            reportListing(a, "OTHER").andExpect(status().isCreated());
        }
        listing = newListing(seller, "One more");
        reportListing(a, "OTHER").andExpect(status().isTooManyRequests());
    }

    // Reporting a person

    /** Reporting a person needs a chat with them (decision 13), so each reporter talks to buyer first. */
    void chatWith(Student owner, Student asker) throws Exception {
        String theirs = newListing(owner, "Something of " + owner.id().toString().substring(0, 4));
        as(asker, post("/api/listings/" + theirs + "/conversation")).andExpect(status().isOk());
    }

    @Test
    void threeReportsPauseAPersonFromPostingAndStartingChatsButKeepTheirChats() throws Exception {
        String existing = startChat(buyer);
        say(buyer, existing, "is it still available").andExpect(status().isCreated());
        chatWith(a, buyer);
        chatWith(b, buyer);
        chatWith(c, buyer);

        reportMember(a, buyer).andExpect(status().isCreated());
        reportMember(b, buyer);
        postListing(buyer, "Desk lamp").andExpect(status().isCreated());
        reportMember(c, buyer);

        postListing(buyer, "Desk lamp").andExpect(status().isForbidden());
        String other = newListing(seller, "Mini fridge");
        listing = other;
        as(buyer, post("/api/listings/" + other + "/conversation")).andExpect(status().isForbidden());
        // The record of what was said stays readable.
        as(buyer, get("/api/conversations/" + existing)).andExpect(jsonPath("$.messages.length()").value(1));
    }

    @Test
    void nobodyReportsThemselvesOrSomeoneWhoDoesNotExist() throws Exception {
        reportMember(a, a).andExpect(status().isConflict());
        reportMember(a, new Student(UUID.randomUUID(), "")).andExpect(status().isNotFound());
    }

    // Blocking

    @Test
    void blockingStopsMessagesBothWaysAndHidesTheChat() throws Exception {
        String chat = startChat(buyer);
        say(buyer, chat, "hello").andExpect(status().isCreated());

        as(seller, put("/api/members/" + buyer.id() + "/block")).andExpect(status().isNoContent());

        say(buyer, chat, "are you there").andExpect(status().isForbidden())
                .andExpect(jsonPath("$.detail").value("You can no longer message this person."));
        say(seller, chat, "bye").andExpect(status().isForbidden());
        as(seller, get("/api/conversations")).andExpect(jsonPath("$.length()").value(0));
        // The blocked person is not told they were blocked, and their own list is unchanged.
        as(buyer, get("/api/conversations")).andExpect(jsonPath("$.length()").value(1));
    }

    @Test
    void aBlockedPersonCannotStartAChatAboutTheBlockersListing() throws Exception {
        as(seller, put("/api/members/" + buyer.id() + "/block")).andExpect(status().isNoContent());
        as(buyer, post("/api/listings/" + listing + "/conversation")).andExpect(status().isForbidden());
    }

    @Test
    void unblockingRestoresMessagesAndTheListShowsWhoIsBlocked() throws Exception {
        String chat = startChat(buyer);
        as(seller, put("/api/members/" + buyer.id() + "/block")).andExpect(status().isNoContent());
        as(seller, put("/api/members/" + buyer.id() + "/block")).andExpect(status().isNoContent()); // twice is fine
        as(seller, get("/api/blocks")).andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].id").value(buyer.id().toString()))
                .andExpect(jsonPath("$[0].displayName").exists());

        as(seller, delete("/api/members/" + buyer.id() + "/block")).andExpect(status().isNoContent());
        say(buyer, chat, "back again").andExpect(status().isCreated());
        as(seller, get("/api/blocks")).andExpect(jsonPath("$.length()").value(0));
    }

    @Test
    void nobodyBlocksThemselves() throws Exception {
        as(a, put("/api/members/" + a.id() + "/block")).andExpect(status().isConflict());
    }

    @Test
    void reportingAndBlockingNeedAMember() throws Exception {
        mvc.perform(post("/api/listings/" + listing + "/report").contentType(MediaType.APPLICATION_JSON).content("{\"reason\":\"SCAM\"}"))
                .andExpect(status().isUnauthorized());
        mvc.perform(put("/api/members/" + buyer.id() + "/block")).andExpect(status().isUnauthorized());
    }

    // Review findings, 28 Nov 2026

    @Test
    void aPausedPersonsListingsLeaveTheFeedAndCannotBeAskedAbout() throws Exception {
        String desk = newListing(buyer, "Desk lamp");
        chatWith(a, buyer);
        chatWith(b, buyer);
        chatWith(c, buyer);
        reportMember(a, buyer);
        reportMember(b, buyer);
        reportMember(c, buyer);
        mvc.perform(get("/api/public/listings").param("q", "desk")).andExpect(jsonPath("$.length()").value(0));
        mvc.perform(get("/api/public/listings/" + desk)).andExpect(status().isNotFound());
        as(seller, post("/api/listings/" + desk + "/conversation")).andExpect(status().isNotFound());
    }

    @Test
    void aPersonCanOnlyBeReportedByStudentsWhoChattedWithThem() throws Exception {
        reportMember(a, buyer).andExpect(status().isForbidden());
        chatWith(a, buyer);
        reportMember(a, buyer).andExpect(status().isCreated());
    }

    @Test
    void threeReportsAtTheSameMomentStillHoldTheListing() throws Exception {
        var pool = java.util.concurrent.Executors.newFixedThreadPool(3);
        try {
            var tasks = new java.util.ArrayList<java.util.concurrent.Callable<Integer>>();
            for (Student s : new Student[] {a, b, c}) {
                tasks.add(() -> reportListing(s, "SCAM").andReturn().getResponse().getStatus());
            }
            for (var f : pool.invokeAll(tasks)) org.assertj.core.api.Assertions.assertThat(f.get()).isEqualTo(201);
        } finally {
            pool.shutdown();
        }
        mvc.perform(get("/api/public/listings/" + listing)).andExpect(status().isNotFound());
    }

    @Test
    void changingStatusNeverClearsAHold() throws Exception {
        reportListing(a, "SCAM");
        reportListing(b, "SCAM");
        reportListing(c, "SCAM");
        as(seller, org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch("/api/listings/" + listing + "/status")
                .contentType(MediaType.APPLICATION_JSON).content("{\"status\":\"PENDING\"}")).andExpect(status().isOk());
        org.assertj.core.api.Assertions.assertThat(
                jdbc.queryForObject("select held_at is not null from listings where id = ?::uuid", Boolean.class, listing)).isTrue();
    }

    @Test
    void aReportedListingCannotBeDeletedToWipeTheReports() throws Exception {
        reportListing(a, "SCAM");
        as(seller, delete("/api/listings/" + listing)).andExpect(status().isConflict());
        org.assertj.core.api.Assertions.assertThat(jdbc.queryForObject("select count(*) from reports", Integer.class)).isEqualTo(1);
    }

    @Test
    void aRepeatedReportDoesNotUseUpADailySlot() throws Exception {
        reportListing(a, "SCAM").andExpect(status().isCreated());
        for (int i = 0; i < 12; i++) reportListing(a, "SCAM").andExpect(status().isConflict());
        listing = newListing(seller, "Another");
        reportListing(a, "SCAM").andExpect(status().isCreated());
    }


    @Test
    void brokenJsonIsA400NotA422() throws Exception {
        as(a, post("/api/listings/" + listing + "/report").contentType(MediaType.APPLICATION_JSON).content("{\"reason\":"))
                .andExpect(status().isBadRequest());
    }
}
