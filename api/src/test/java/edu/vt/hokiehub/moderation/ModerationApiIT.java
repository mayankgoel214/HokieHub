package edu.vt.hokiehub.moderation;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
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

/** The admin screen behind decision 13: a person decides what the thresholds did, and every decision is logged. */
@ApiIT
class ModerationApiIT {

    @Autowired MockMvc mvc;
    @Autowired JdbcTemplate jdbc;
    @Autowired StringRedisTemplate redis;

    record Student(UUID id, String token) {}

    Student mod, seller, a, b, c, d, e, f;
    String listing;

    @BeforeEach
    void setUp() throws Exception {
        jdbc.execute("truncate listings, reports, blocks, moderators, moderation_log cascade");
        jdbc.update("update members set restricted_at = null, reviewed_at = null"); // other test classes pause people
        redis.getConnectionFactory().getConnection().serverCommands().flushAll();
        mod = student("mod");
        jdbc.update("insert into moderators (member_id) values (?)", mod.id());
        seller = student("seller");
        a = student("a");
        b = student("b");
        c = student("c");
        d = student("d");
        e = student("e");
        f = student("f");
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

    String newListing(Student s, String title) throws Exception {
        return JsonPath.read(as(s, post("/api/listings").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"kind\":\"ITEM\",\"title\":\"" + title + "\",\"priceCents\":4000,\"category\":\"KITCHEN\",\"condition\":\"GOOD\"}"))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString(), "$.id");
    }

    void report(Student s) throws Exception {
        as(s, post("/api/listings/" + listing + "/report").contentType(MediaType.APPLICATION_JSON)
                .content("{\"reason\":\"SCAM\",\"note\":\"asked for a deposit\"}")).andExpect(status().isCreated());
    }

    void holdTheListing() throws Exception {
        report(a);
        report(b);
        report(c);
    }

    /** Pauses the seller: three students who each chatted with them report them. */
    void pauseTheSeller() throws Exception {
        for (Student s : new Student[] {a, b, c}) {
            as(s, post("/api/listings/" + listing + "/conversation")).andExpect(status().isOk());
            as(s, post("/api/members/" + seller.id() + "/report").contentType(MediaType.APPLICATION_JSON)
                    .content("{\"reason\":\"HARASSMENT\"}")).andExpect(status().isCreated());
        }
    }

    ResultActions decide(Student s, String path, String reason) throws Exception {
        return as(s, post("/api/moderation/" + path).contentType(MediaType.APPLICATION_JSON)
                .content("{\"reason\":\"" + reason + "\"}"));
    }

    @Test
    void onlyModeratorsGetIn() throws Exception {
        holdTheListing();
        as(a, get("/api/moderation/queue")).andExpect(status().isForbidden());
        decide(a, "listings/" + listing + "/release", "looks fine").andExpect(status().isForbidden());
        mvc.perform(get("/api/moderation/queue")).andExpect(status().isUnauthorized());
        as(mod, get("/api/me")).andExpect(jsonPath("$.moderator").value(true));
        as(a, get("/api/me")).andExpect(jsonPath("$.moderator").value(false));
    }

    /** The queue shows what was reported and why, never who reported it. */
    @Test
    void theQueueShowsHeldListingsWithTheirReportsButNotTheReporters() throws Exception {
        holdTheListing();
        as(mod, get("/api/moderation/queue"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.listings.length()").value(1))
                .andExpect(jsonPath("$.listings[0].id").value(listing))
                .andExpect(jsonPath("$.listings[0].owner.id").value(seller.id().toString()))
                .andExpect(jsonPath("$.listings[0].status").value("OPEN"))
                .andExpect(jsonPath("$.listings[0].reports.length()").value(3))
                .andExpect(jsonPath("$.listings[0].reports[0].reason").value("SCAM"))
                .andExpect(jsonPath("$.listings[0].reports[0].note").value("asked for a deposit"))
                .andExpect(jsonPath("$.listings[0].reports[0].reporterId").doesNotExist())
                .andExpect(jsonPath("$.listings[0].photos").isArray())
                .andExpect(jsonPath("$.members.length()").value(0));
    }

    @Test
    void releasingPutsTheListingBackAndIsLogged() throws Exception {
        holdTheListing();
        decide(mod, "listings/" + listing + "/release", "Tour was offered before any deposit").andExpect(status().isNoContent());
        mvc.perform(get("/api/public/listings/" + listing)).andExpect(status().isOk());
        as(mod, get("/api/moderation/queue")).andExpect(jsonPath("$.listings.length()").value(0));
        as(mod, get("/api/moderation/log"))
                .andExpect(jsonPath("$[0].action").value("RELEASE_LISTING"))
                .andExpect(jsonPath("$[0].target").value("Spring sublet at The Edge"))
                .andExpect(jsonPath("$[0].reason").value("Tour was offered before any deposit"))
                .andExpect(jsonPath("$[0].moderator").exists());
    }

    /** After a release, the old reports are spent: one new report must not hide it again, three new ones do. */
    @Test
    void afterAReleaseItTakesThreeNewReportsToHoldItAgain() throws Exception {
        holdTheListing();
        decide(mod, "listings/" + listing + "/release", "fine").andExpect(status().isNoContent());
        report(d);
        report(e);
        mvc.perform(get("/api/public/listings/" + listing)).andExpect(status().isOk());
        report(f);
        mvc.perform(get("/api/public/listings/" + listing)).andExpect(status().isNotFound());
    }

    @Test
    void closingAHeldListingEndsItForGood() throws Exception {
        holdTheListing();
        decide(mod, "listings/" + listing + "/close", "Asked three people for deposits").andExpect(status().isNoContent());
        as(seller, get("/api/listings/mine")).andExpect(jsonPath("$[0].status").value("CLOSED"));
        as(mod, get("/api/moderation/queue")).andExpect(jsonPath("$.listings.length()").value(0));
        as(mod, get("/api/moderation/log")).andExpect(jsonPath("$[0].action").value("CLOSE_LISTING"));
    }

    @Test
    void aDecisionNeedsAReasonAndAListingThatIsActuallyHeld() throws Exception {
        decide(mod, "listings/" + listing + "/release", "fine").andExpect(status().isConflict());
        holdTheListing();
        decide(mod, "listings/" + listing + "/release", " ").andExpect(status().isUnprocessableContent());
        decide(mod, "listings/" + listing + "/release", "x".repeat(501)).andExpect(status().isUnprocessableContent());
        decide(mod, "listings/" + UUID.randomUUID() + "/release", "fine").andExpect(status().isNotFound());
    }

    @Test
    void liftingAPauseLetsThePersonPostAgain() throws Exception {
        pauseTheSeller();
        as(mod, get("/api/moderation/queue")).andExpect(jsonPath("$.members[0].id").value(seller.id().toString()))
                .andExpect(jsonPath("$.members[0].reports.length()").value(3));
        decide(mod, "members/" + seller.id() + "/lift", "Misunderstanding over a price").andExpect(status().isNoContent());
        as(seller, get("/api/me")).andExpect(jsonPath("$.paused").value(false));
        newListing(seller, "Desk lamp");
        as(mod, get("/api/moderation/queue")).andExpect(jsonPath("$.members.length()").value(0));
    }

    /** Upholding keeps the pause but takes the case out of the queue, so the queue only holds open cases. */
    @Test
    void upholdingAPauseKeepsItAndClosesTheCase() throws Exception {
        pauseTheSeller();
        decide(mod, "members/" + seller.id() + "/uphold", "Harassed three buyers").andExpect(status().isNoContent());
        as(seller, get("/api/me")).andExpect(jsonPath("$.paused").value(true));
        as(mod, get("/api/moderation/queue")).andExpect(jsonPath("$.members.length()").value(0));
        as(mod, get("/api/moderation/log")).andExpect(jsonPath("$[0].action").value("UPHOLD_PAUSE"));
    }

    @Test
    void aModeratorCannotDecideTheirOwnCase() throws Exception {
        listing = newListing(mod, "Moderator's own fridge");
        holdTheListing();
        decide(mod, "listings/" + listing + "/release", "mine is fine").andExpect(status().isConflict());
    }

    /** Reading the notes against yourself could tell you who reported you. */
    @Test
    void aModeratorNeverSeesReportsAboutThemselves() throws Exception {
        listing = newListing(mod, "Moderator's own fridge");
        holdTheListing();
        as(mod, get("/api/moderation/queue")).andExpect(jsonPath("$.listings.length()").value(0));
    }

    @Test
    void aPausedModeratorLosesTheScreen() throws Exception {
        jdbc.update("update members set restricted_at = now() where id = ?", mod.id());
        as(mod, get("/api/moderation/queue")).andExpect(status().isForbidden());
        as(mod, get("/api/me")).andExpect(jsonPath("$.moderator").value(false));
    }

    /** Two moderators on stale pages: the second decision is refused, not silently layered on the first. */
    @Test
    void aPauseCanBeDecidedOnlyOnce() throws Exception {
        pauseTheSeller();
        decide(mod, "members/" + seller.id() + "/uphold", "Harassed three buyers").andExpect(status().isNoContent());
        Student mod2 = student("mod2");
        jdbc.update("insert into moderators (member_id) values (?)", mod2.id());
        decide(mod2, "members/" + seller.id() + "/lift", "Looks fine to me").andExpect(status().isConflict());
    }

    /** Lifted, then three new students report again: the case comes back to the queue. */
    @Test
    void aLiftedPersonPausedAgainReturnsToTheQueue() throws Exception {
        pauseTheSeller();
        decide(mod, "members/" + seller.id() + "/lift", "Misunderstanding").andExpect(status().isNoContent());
        for (Student s : new Student[] {d, e, f}) {
            as(s, post("/api/listings/" + listing + "/conversation")).andExpect(status().isOk());
            as(s, post("/api/members/" + seller.id() + "/report").contentType(MediaType.APPLICATION_JSON)
                    .content("{\"reason\":\"SCAM\"}")).andExpect(status().isCreated());
        }
        as(seller, get("/api/me")).andExpect(jsonPath("$.paused").value(true));
        as(mod, get("/api/moderation/queue")).andExpect(jsonPath("$.members[0].id").value(seller.id().toString()))
                .andExpect(jsonPath("$.members[0].reports.length()").value(3));
    }

    /** An audit log nobody can quietly rewrite, not even with direct SQL. */
    @Test
    void theLogCannotBeEditedOrDeleted() throws Exception {
        holdTheListing();
        decide(mod, "listings/" + listing + "/release", "fine").andExpect(status().isNoContent());
        assertThatThrownBy(() -> jdbc.update("update moderation_log set reason = 'changed'")).rootCause().hasMessageContaining("append only");
        assertThatThrownBy(() -> jdbc.update("delete from moderation_log")).rootCause().hasMessageContaining("append only");
    }
}
