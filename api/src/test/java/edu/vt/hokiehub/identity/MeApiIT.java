package edu.vt.hokiehub.identity;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import edu.vt.hokiehub.support.ApiIT;
import edu.vt.hokiehub.support.TestTokens;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.web.servlet.MockMvc;

@ApiIT
class MeApiIT {

    @Autowired MockMvc mvc;
    @Autowired org.springframework.jdbc.core.JdbcTemplate jdbc;

    @Test
    void aFirstRequestCreatesTheMemberWithAFriendlyName() throws Exception {
        UUID id = UUID.randomUUID();
        mvc.perform(get("/api/me").header("Authorization", "Bearer " + TestTokens.member(id, "Jane.Doe@VT.edu")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(id.toString()))
                .andExpect(jsonPath("$.email").value("jane.doe@vt.edu"))
                .andExpect(jsonPath("$.displayName").value("Jane D."));
    }

    @Test
    void aSecondRequestIsTheSameMember() throws Exception {
        UUID id = UUID.randomUUID();
        String token = TestTokens.member(id, "repeat" + id.toString().substring(0, 6) + "@vt.edu");
        mvc.perform(get("/api/me").header("Authorization", "Bearer " + token)).andExpect(status().isOk());
        mvc.perform(get("/api/me").header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(id.toString()));
    }

    /** A paused student is told so on their own profile, instead of meeting refusals with no reason. */
    @Test
    void meSaysWhetherIAmPaused() throws Exception {
        UUID id = UUID.randomUUID();
        String token = TestTokens.member(id, "paused" + id.toString().substring(0, 6) + "@vt.edu");
        mvc.perform(get("/api/me").header("Authorization", "Bearer " + token)).andExpect(jsonPath("$.paused").value(false));
        jdbc.update("update members set restricted_at = now() where id = ?", id);
        mvc.perform(get("/api/me").header("Authorization", "Bearer " + token)).andExpect(jsonPath("$.paused").value(true));
    }

    @Test
    void noTokenIsUnauthorised() throws Exception {
        mvc.perform(get("/api/me")).andExpect(status().isUnauthorized());
    }

    @Test
    void aGmailTokenSignedByTheRealKeyIsStillRefused() throws Exception {
        String token = TestTokens.member(UUID.randomUUID(), "hokie@gmail.com");
        mvc.perform(get("/api/me").header("Authorization", "Bearer " + token)).andExpect(status().isUnauthorized());
    }

    @Test
    void aPasswordOnlyTokenIsRefused() throws Exception {
        String token = TestTokens.sign(UUID.randomUUID(), "hokie@vt.edu", "password", TestTokens.ISSUER);
        mvc.perform(get("/api/me").header("Authorization", "Bearer " + token)).andExpect(status().isUnauthorized());
    }

    @Test
    void aTokenFromAnotherIssuerIsRefused() throws Exception {
        String token = TestTokens.sign(UUID.randomUUID(), "hokie@vt.edu", "otp", "https://evil.example/auth/v1");
        mvc.perform(get("/api/me").header("Authorization", "Bearer " + token)).andExpect(status().isUnauthorized());
    }

    @Test
    void anAudienceThatOnlyContainsTheWordIsRefused() throws Exception {
        String token = TestTokens.sign(UUID.randomUUID(), "hokie@vt.edu", "otp", TestTokens.ISSUER, "unauthenticated");
        mvc.perform(get("/api/me").header("Authorization", "Bearer " + token)).andExpect(status().isUnauthorized());
    }

    @Test
    void aRecreatedAccountWithTheSameAddressGetsAClearConflictNotA500() throws Exception {
        String email = "again" + UUID.randomUUID().toString().substring(0, 6) + "@vt.edu";
        mvc.perform(get("/api/me").header("Authorization", "Bearer " + TestTokens.member(UUID.randomUUID(), email)))
                .andExpect(status().isOk());
        mvc.perform(get("/api/me").header("Authorization", "Bearer " + TestTokens.member(UUID.randomUUID(), email)))
                .andExpect(status().isConflict());
    }
}
