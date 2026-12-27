package edu.vt.hokiehub.listing;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import edu.vt.hokiehub.support.ApiIT;
import edu.vt.hokiehub.support.TestTokens;
import jakarta.persistence.EntityManagerFactory;
import java.time.Instant;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.UUID;
import org.hibernate.SessionFactory;
import org.hibernate.stat.Statistics;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

@ApiIT
@TestPropertySource(properties = "spring.jpa.properties.hibernate.generate_statistics=true")
class ListingApiIT {

    @Autowired MockMvc mvc;
    @Autowired JdbcTemplate jdbc;
    @Autowired EntityManagerFactory emf;
    @Autowired org.springframework.transaction.support.TransactionTemplate tx;

    String alice;
    String bob;

    @BeforeEach
    void members() throws Exception {
        jdbc.execute("truncate listings cascade");
        alice = TestTokens.member(UUID.randomUUID(), "alice" + UUID.randomUUID().toString().substring(0, 5) + "@vt.edu");
        bob = TestTokens.member(UUID.randomUUID(), "bob" + UUID.randomUUID().toString().substring(0, 5) + "@vt.edu");
        mvc.perform(get("/api/me").header("Authorization", "Bearer " + alice)).andExpect(status().isOk());
    }

    ResultActions postAs(String token, String json) throws Exception {
        return mvc.perform(post("/api/listings").header("Authorization", "Bearer " + token)
                .contentType(MediaType.APPLICATION_JSON).content(json));
    }

    String id(ResultActions r) throws Exception {
        return JsonPath.read(r.andReturn().getResponse().getContentAsString(), "$.id");
    }

    static String sublet() {
        LocalDate start = LocalDate.now().plusDays(30);
        return """
            {"kind":"SUBLET","title":"Spring sublet at The Edge","body":"1BR of 4, own bathroom","priceCents":65000,
             "area":"The Edge","startsOn":"%s","endsOn":"%s","bedrooms":1,"furnished":true}
            """.formatted(start, start.plusDays(120));
    }

    static String ticket(int price, int face) {
        return """
            {"kind":"TICKET","title":"Student ticket vs Clemson","priceCents":%d,"sport":"FOOTBALL",
             "opponent":"Clemson","gameOn":"%s","faceValueCents":%d}
            """.formatted(price, LocalDate.now().plusDays(5), face);
    }

    static String ride() {
        return """
            {"kind":"RIDE","title":"Driving home for break","priceCents":2000,"role":"OFFERING",
             "origin":"Blacksburg","destination":"Tysons, NoVA","departsAt":"%s","seats":3}
            """.formatted(Instant.now().plus(10, ChronoUnit.DAYS));
    }

    static String item(String title, String category) {
        return """
            {"kind":"ITEM","title":"%s","priceCents":4000,"category":"%s","condition":"GOOD"}
            """.formatted(title, category);
    }

    @Test
    void eachKindPostsAndComesBackWithItsDetails() throws Exception {
        postAs(alice, sublet()).andExpect(status().isCreated())
                .andExpect(jsonPath("$.kind").value("SUBLET"))
                .andExpect(jsonPath("$.details.area").value("The Edge"))
                .andExpect(jsonPath("$.owner.verifiedVt").value(true))
                .andExpect(jsonPath("$.owner.memberSince").isNotEmpty())
                .andExpect(jsonPath("$.owner.email").doesNotExist());
        postAs(alice, ticket(2500, 2500)).andExpect(status().isCreated()).andExpect(jsonPath("$.details.faceValueCents").value(2500));
        postAs(alice, ride()).andExpect(status().isCreated()).andExpect(jsonPath("$.details.seats").value(3));
        postAs(alice, item("Mini fridge", "KITCHEN")).andExpect(status().isCreated()).andExpect(jsonPath("$.details.category").value("KITCHEN"));

        mvc.perform(get("/api/public/listings")).andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(4));
        mvc.perform(get("/api/public/listings").param("kind", "RIDE")).andExpect(jsonPath("$.length()").value(1));
    }

    @Test
    void aTicketAboveFaceValueIsRefusedWithTheRule() throws Exception {
        postAs(alice, ticket(4000, 2500))
                .andExpect(status().isUnprocessableContent())
                .andExpect(jsonPath("$.errors.priceCents").value("Virginia Tech does not allow student tickets to be sold above face value."));
    }

    @Test
    void theDatabaseRefusesAnAboveFaceTicketEvenWhenTheServiceIsSkipped() throws Exception {
        String id = id(postAs(alice, ticket(2500, 2500)));
        assertThatThrownBy(() -> jdbc.update("update listings set price_cents = 9000 where id = ?::uuid", id))
                .hasMessageContaining("ticket price above face value");
    }

    @Test
    void missingFieldsComeBackKeyedByField() throws Exception {
        postAs(alice, "{\"kind\":\"ITEM\",\"title\":\"x\",\"priceCents\":-1}")
                .andExpect(status().isUnprocessableContent())
                .andExpect(jsonPath("$.errors.title").exists())
                .andExpect(jsonPath("$.errors.priceCents").exists())
                .andExpect(jsonPath("$.errors.category").exists());
    }

    @Test
    void postingNeedsAMember() throws Exception {
        mvc.perform(post("/api/listings").contentType(MediaType.APPLICATION_JSON).content(item("Desk", "FURNITURE")))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void onlyTheOwnerCanChangeOrDelete() throws Exception {
        String id = id(postAs(alice, item("Desk lamp", "FURNITURE")));
        mvc.perform(patch("/api/listings/" + id + "/status").header("Authorization", "Bearer " + bob)
                        .contentType(MediaType.APPLICATION_JSON).content("{\"status\":\"CLOSED\"}"))
                .andExpect(status().isForbidden());
        mvc.perform(delete("/api/listings/" + id).header("Authorization", "Bearer " + bob)).andExpect(status().isForbidden());
        mvc.perform(delete("/api/listings/" + id).header("Authorization", "Bearer " + alice)).andExpect(status().isNoContent());
        mvc.perform(get("/api/public/listings/" + id)).andExpect(status().isNotFound());
    }

    @Test
    void aClosedListingLeavesTheFeedAndCannotReopen() throws Exception {
        String id = id(postAs(alice, item("Desk chair", "FURNITURE")));
        String close = "{\"status\":\"CLOSED\"}";
        mvc.perform(patch("/api/listings/" + id + "/status").header("Authorization", "Bearer " + alice)
                .contentType(MediaType.APPLICATION_JSON).content(close)).andExpect(status().isOk());
        mvc.perform(get("/api/public/listings")).andExpect(jsonPath("$.length()").value(0));
        mvc.perform(patch("/api/listings/" + id + "/status").header("Authorization", "Bearer " + alice)
                        .contentType(MediaType.APPLICATION_JSON).content("{\"status\":\"OPEN\"}"))
                .andExpect(status().isConflict());
    }

    ResultActions moveAs(String token, String id, String status) throws Exception {
        return mvc.perform(patch("/api/listings/" + id + "/status").header("Authorization", "Bearer " + token)
                .contentType(MediaType.APPLICATION_JSON).content("{\"status\":\"" + status + "\"}"));
    }

    /** My listings: everything I own in every state, newest first, and nobody else's. */
    @Test
    void myListingsShowEverythingIOwnAndNothingElse() throws Exception {
        String older = id(postAs(alice, item("Desk chair", "FURNITURE")));
        String newer = id(postAs(alice, item("Desk lamp", "FURNITURE")));
        postAs(bob, item("Bob's bike", "BIKES")).andExpect(status().isCreated());
        moveAs(alice, older, "CLOSED").andExpect(status().isOk());

        mvc.perform(get("/api/listings/mine").header("Authorization", "Bearer " + alice))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(2))
                .andExpect(jsonPath("$[0].id").value(newer))
                .andExpect(jsonPath("$[1].id").value(older))
                .andExpect(jsonPath("$[1].status").value("CLOSED"));
        mvc.perform(get("/api/listings/mine")).andExpect(status().isUnauthorized());
    }

    /** Pending: the owner is holding it for someone. It leaves the feed, its page and chats stay, and it can come back. */
    @Test
    void pendingLeavesTheFeedAndReopeningBringsItBack() throws Exception {
        String id = id(postAs(alice, item("Mini fridge", "KITCHEN")));
        moveAs(alice, id, "PENDING").andExpect(status().isOk()).andExpect(jsonPath("$.status").value("PENDING"));
        mvc.perform(get("/api/public/listings")).andExpect(jsonPath("$.length()").value(0));
        mvc.perform(get("/api/public/listings/" + id)).andExpect(status().isOk()).andExpect(jsonPath("$.status").value("PENDING"));

        moveAs(alice, id, "OPEN").andExpect(status().isOk());
        mvc.perform(get("/api/public/listings")).andExpect(jsonPath("$[0].id").value(id));
    }

    @Test
    void movingToTheSameStatusIsAConflictNotASilentSuccess() throws Exception {
        String id = id(postAs(alice, item("Mini fridge", "KITCHEN")));
        moveAs(alice, id, "OPEN").andExpect(status().isConflict());
        moveAs(alice, id, "MAYBE").andExpect(status().isUnprocessableContent());
    }

    /** Twenty a day covers a whole move-out sale; a spammer stops at the twenty-first. */
    @Test
    void theTwentyFirstListingInADayIsRefused() throws Exception {
        String carol = TestTokens.member(UUID.randomUUID(), "carol" + UUID.randomUUID().toString().substring(0, 5) + "@vt.edu");
        for (int i = 0; i < 20; i++) {
            postAs(carol, item("Box " + i, "OTHER")).andExpect(status().isCreated());
        }
        postAs(carol, item("Box 21", "OTHER")).andExpect(status().isTooManyRequests());
        postAs(alice, item("Lamp", "FURNITURE")).andExpect(status().isCreated()); // the limit is per student
    }

    /** A ride that has left, a game that was played, a sublet that is over: off the feed with nobody touching it. */
    @Test
    void listingsWhoseMomentHasPassedLeaveTheFeedButKeepTheirPage() throws Exception {
        String ride = id(postAs(alice, ride()));
        String ticket = id(postAs(alice, ticket(2500, 2500)));
        String sublet = id(postAs(alice, sublet()));
        String desk = id(postAs(alice, item("Desk", "FURNITURE")));
        mvc.perform(get("/api/public/listings")).andExpect(jsonPath("$.length()").value(4));

        jdbc.update("update ride_details set departs_at = now() - interval '1 minute' where listing_id = ?::uuid", ride);
        jdbc.update("update ticket_details set game_on = current_date - 2 where listing_id = ?::uuid", ticket);
        jdbc.update("update sublet_details set starts_on = current_date - 90, ends_on = current_date - 2 where listing_id = ?::uuid", sublet);

        mvc.perform(get("/api/public/listings")).andExpect(jsonPath("$.length()").value(1)).andExpect(jsonPath("$[0].id").value(desk));
        mvc.perform(get("/api/public/listings/" + ride)).andExpect(status().isOk());
    }

    /** Game day itself still counts: a ticket is wanted right up to kickoff. */
    @Test
    void aTicketStaysOnTheFeedOnGameDay() throws Exception {
        String ticket = id(postAs(alice, ticket(2500, 2500)));
        jdbc.update("update ticket_details set game_on = (now() at time zone 'America/New_York')::date where listing_id = ?::uuid", ticket);
        mvc.perform(get("/api/public/listings")).andExpect(jsonPath("$[0].id").value(ticket));
    }

    /** The words students actually type, including ones that appear only in a details table. */
    @Test
    void searchFindsWhatStudentsTypeNotJustTitles() throws Exception {
        postAs(alice, item("Trek FX 2", "BIKES"));
        postAs(alice, sublet());
        postAs(alice, ride());
        postAs(alice, ticket(2500, 2500));
        postAs(alice, item("Calc 2 help", "SERVICES").replace("\"GOOD\"", "\"NOT_APPLICABLE\""));

        expectFirst("bike", "Trek FX 2");
        expectFirst("sublease", "Spring sublet at The Edge");
        expectFirst("NoVA", "Driving home for break");
        expectFirst("football", "Student ticket vs Clemson");
        expectFirst("tutoring", "Calc 2 help");
        mvc.perform(get("/api/public/listings").param("q", "kayak")).andExpect(jsonPath("$.length()").value(0));
    }

    private void expectFirst(String q, String title) throws Exception {
        mvc.perform(get("/api/public/listings").param("q", q)).andExpect(jsonPath("$[0].title").value(title));
    }

    /** v1 measured 62 statements for a page before its fix. A page here must stay at 2 whatever its size. */
    @Test
    void aFeedPageCostsTwoStatementsRegardlessOfSize() throws Exception {
        for (int i = 0; i < 12; i++) {
            postAs(i % 2 == 0 ? alice : bob, i % 3 == 0 ? ride() : item("Textbook " + i, "TEXTBOOKS"));
        }
        Statistics stats = emf.unwrap(SessionFactory.class).getStatistics();
        stats.clear();
        mvc.perform(get("/api/public/listings").param("size", "12")).andExpect(jsonPath("$.length()").value(12));
        assertThat(stats.getPrepareStatementCount()).isEqualTo(2);
    }

    @Test
    void pageSizeIsCappedAtFifty() throws Exception {
        jdbc.update("""
                insert into listings (id, owner_id, kind, title, price_cents)
                select gen_random_uuid(), (select id from members limit 1), 'ITEM', 'Book ' || n, 100
                from generate_series(1, 55) n""");
        jdbc.update("insert into item_details select id, 'TEXTBOOKS', 'GOOD' from listings");
        mvc.perform(get("/api/public/listings").param("size", "100000")).andExpect(jsonPath("$.length()").value(50));
    }

    @Test
    void anAbsurdPageNumberIsAnEmptyPageNotA500() throws Exception {
        postAs(alice, item("Desk", "FURNITURE"));
        mvc.perform(get("/api/public/listings").param("page", "2147483647").param("size", "50"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(0));
    }

    @Test
    void aNullByteInATitleIsRemovedNotA500() throws Exception {
        postAs(alice, item("Desk\\u0000 lamp", "FURNITURE")).andExpect(status().isCreated()).andExpect(jsonPath("$.title").value("Desk lamp"));
    }

    @Test
    void paddedTextIsTrimmedBeforeItIsChecked() throws Exception {
        postAs(alice, item("   ab   ", "FURNITURE"))
                .andExpect(status().isUnprocessableContent())
                .andExpect(jsonPath("$.errors.title").exists());
        postAs(alice, item("  Desk lamp  ", "FURNITURE"))
                .andExpect(status().isCreated()).andExpect(jsonPath("$.title").value("Desk lamp"));
    }

    @Test
    void theDatabaseRefusesATicketWhoseDetailsPutFaceValueBelowThePrice() {
        UUID owner = jdbc.queryForObject("select id from members limit 1", UUID.class);
        UUID id = UUID.randomUUID();
        assertThatThrownBy(() -> tx.executeWithoutResult(s -> {
            jdbc.update("insert into listings (id, owner_id, kind, title, price_cents) values (?, ?, 'TICKET', 'Ticket', 5000)", id, owner);
            jdbc.update("insert into ticket_details values (?, 'FOOTBALL', 'Clemson', current_date + 3, 2500)", id);
        })).hasMessageContaining("ticket price above face value");
    }

    @Test
    void aStrangeSearchIsAnEmptyResultNotAnError() throws Exception {
        for (String q : new String[] {"\0", "zzz\0zzz", "zq".repeat(5000), "((( ' or 1=1 --"}) {
            mvc.perform(get("/api/public/listings").param("q", q)).andExpect(status().isOk());
        }
    }
}
