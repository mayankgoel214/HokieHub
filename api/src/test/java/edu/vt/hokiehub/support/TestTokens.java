package edu.vt.hokiehub.support;

import com.nimbusds.jose.JOSEException;
import com.nimbusds.jose.JWSAlgorithm;
import com.nimbusds.jose.JWSHeader;
import com.nimbusds.jose.crypto.RSASSASigner;
import com.nimbusds.jose.jwk.RSAKey;
import com.nimbusds.jose.jwk.gen.RSAKeyGenerator;
import com.nimbusds.jwt.JWTClaimsSet;
import com.nimbusds.jwt.SignedJWT;
import edu.vt.hokiehub.config.AuthProperties;
import edu.vt.hokiehub.config.TokenRules;
import java.util.Date;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Primary;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.NimbusJwtDecoder;

/**
 * Signs tokens shaped like Supabase's with a key made for the test run. The decoder uses the
 * production {@link TokenRules}, so integration tests exercise the real membership rule.
 */
@TestConfiguration(proxyBeanMethods = false)
public class TestTokens {

    public static final String ISSUER = "http://127.0.0.1:56321/auth/v1";
    private static final RSAKey KEY = generate();

    @Bean
    @Primary
    JwtDecoder testJwtDecoder(AuthProperties auth) throws JOSEException {
        NimbusJwtDecoder decoder = NimbusJwtDecoder.withPublicKey(KEY.toRSAPublicKey()).build();
        decoder.setJwtValidator(TokenRules.forProperties(auth));
        return decoder;
    }

    public static String member(UUID id, String email) {
        return sign(id, email, "otp", ISSUER);
    }

    public static String sign(UUID id, String email, String method, String issuer) {
        return sign(id, email, method, issuer, "authenticated");
    }

    /** A valid member token that expires after the given number of seconds. */
    public static String memberExpiringIn(UUID id, String email, int seconds) {
        return sign(id, email, "otp", ISSUER, "authenticated", seconds);
    }

    public static String sign(UUID id, String email, String method, String issuer, String audience) {
        return sign(id, email, method, issuer, audience, 3600);
    }

    public static String sign(UUID id, String email, String method, String issuer, String audience, int lifetimeSeconds) {
        JWTClaimsSet claims = new JWTClaimsSet.Builder()
                .subject(id.toString())
                .issuer(issuer)
                .audience(audience)
                .claim("email", email)
                .claim("role", "authenticated")
                .claim("is_anonymous", false)
                .claim("hh_email_confirmed", true)
                .claim("amr", List.of(Map.of("method", method, "timestamp", 1_764_000_000L)))
                .issueTime(new Date())
                .expirationTime(new Date(System.currentTimeMillis() + lifetimeSeconds * 1000L))
                .build();
        try {
            SignedJWT jwt = new SignedJWT(new JWSHeader.Builder(JWSAlgorithm.RS256).keyID(KEY.getKeyID()).build(), claims);
            jwt.sign(new RSASSASigner(KEY));
            return jwt.serialize();
        } catch (JOSEException e) {
            throw new IllegalStateException(e);
        }
    }

    private static RSAKey generate() {
        try {
            return new RSAKeyGenerator(2048).keyID("test").generate();
        } catch (JOSEException e) {
            throw new IllegalStateException(e);
        }
    }
}
