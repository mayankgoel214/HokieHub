package edu.vt.hokiehub.identity;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.security.oauth2.jwt.Jwt;

/**
 * v1 said "verified @vt.edu accounts only" while anyone could sign up as an address they did not
 * own. These tests pin the rule the API itself enforces, whatever the sign-in page does.
 */
class VtMemberTokenValidatorTest {

    private final VtMemberTokenValidator validator =
            new VtMemberTokenValidator("vt.edu", Set.of("otp", "magiclink", "email/signup"));

    @Test
    void acceptsAConfirmedVtAddressSignedInByEmailCode() {
        assertThat(validator.validate(token("hokie@vt.edu", "otp", false)).hasErrors()).isFalse();
    }

    @Test
    void acceptsUppercaseAddresses() {
        assertThat(validator.validate(token("Hokie.Bird@VT.EDU", "magiclink", false)).hasErrors()).isFalse();
    }

    @ParameterizedTest
    @ValueSource(strings = {
        "hokie@gmail.com",
        "hokie@vt.edu.evil.com",
        "hokie@cs.vt.edu",
        "hokie@notvt.edu",
        "vt.edu@gmail.com",
        "hokie@vt.edu ",
        "@vt.edu",
        "hokie",
        "hokie+second@vt.edu", // the same inbox again would be a second account, and a second vote to hide a listing
        "ho,kie@vt.edu",
        "h\u00f6kie@vt.edu"
    })
    void refusesAnythingThatIsNotExactlyAVtAddress(String email) {
        assertThat(validator.validate(token(email, "otp", false)).hasErrors()).isTrue();
    }

    @Test
    void refusesATokenWithNoEmail() {
        Jwt jwt = base().claim("amr", List.of(Map.of("method", "otp"))).build();
        assertThat(validator.validate(jwt).hasErrors()).isTrue();
    }

    @Test
    void refusesAPasswordOnlySignInBecauseItNeverProvedTheInbox() {
        assertThat(validator.validate(token("hokie@vt.edu", "password", false)).hasErrors()).isTrue();
    }

    @Test
    void refusesAnonymousSessions() {
        assertThat(validator.validate(token("hokie@vt.edu", "otp", true)).hasErrors()).isTrue();
    }

    @Test
    void refusesATokenWithNoAuthenticationMethods() {
        Jwt jwt = base().claim("email", "hokie@vt.edu").claim("hh_email_confirmed", true).build();
        assertThat(validator.validate(jwt).hasErrors()).isTrue();
    }

    @Test
    void acceptsWhenAnyRecordedMethodProvesTheInbox() {
        Jwt jwt = base()
                .claim("email", "hokie@vt.edu")
                .claim("hh_email_confirmed", true)
                .claim("amr", List.of(Map.of("method", "password"), Map.of("method", "otp")))
                .build();
        assertThat(validator.validate(jwt).hasErrors()).isFalse();
    }

    @Test
    void refusesATokenWhoseEmailWasNeverConfirmed() {
        // Closes the gap the first review found: amr says how someone signed in, not that the
        // address now in the token was proven. Supabase's access-token hook stamps that.
        Jwt jwt = base()
                .claim("email", "victim@vt.edu")
                .claim("amr", List.of(Map.of("method", "otp")))
                .claim("hh_email_confirmed", false)
                .build();
        assertThat(validator.validate(jwt).hasErrors()).isTrue();
    }

    @Test
    void refusesATokenFromAProjectWithoutTheHook() {
        Jwt jwt = base().claim("email", "hokie@vt.edu").claim("amr", List.of(Map.of("method", "otp"))).build();
        assertThat(validator.validate(jwt).hasErrors()).isTrue();
    }

    static Jwt token(String email, String method, boolean anonymous) {
        return base()
                .claim("email", email)
                .claim("is_anonymous", anonymous)
                .claim("hh_email_confirmed", true)
                .claim("amr", List.of(Map.of("method", method, "timestamp", 1_764_000_000)))
                .build();
    }

    private static Jwt.Builder base() {
        return Jwt.withTokenValue("t")
                .header("alg", "RS256")
                .subject("6f1c2d3e-0000-4000-8000-000000000001")
                .issuedAt(Instant.now())
                .expiresAt(Instant.now().plusSeconds(3600));
    }
}
