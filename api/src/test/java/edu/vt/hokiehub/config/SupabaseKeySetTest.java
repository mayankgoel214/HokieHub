package edu.vt.hokiehub.config;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.nimbusds.jose.JWSAlgorithm;
import com.nimbusds.jose.JWSHeader;
import com.nimbusds.jose.JWSSigner;
import com.nimbusds.jose.crypto.ECDSASigner;
import com.nimbusds.jose.crypto.MACSigner;
import com.nimbusds.jose.jwk.Curve;
import com.nimbusds.jose.jwk.ECKey;
import com.nimbusds.jose.jwk.JWKSet;
import com.nimbusds.jose.jwk.gen.ECKeyGenerator;
import com.nimbusds.jwt.JWTClaimsSet;
import com.nimbusds.jwt.SignedJWT;
import com.sun.net.httpserver.HttpServer;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.Date;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.springframework.security.oauth2.jwt.JwtException;
import org.springframework.security.oauth2.jwt.NimbusJwtDecoder;

/**
 * The production decoder against a key set shaped exactly like Supabase's: an ES256 public key
 * served over HTTP. Spring's default accepts only RS256, which refused every real Supabase token
 * (found by sending a real local Supabase token to the running API, 28 Nov 2026).
 */
class SupabaseKeySetTest {

    static final String ISSUER = "http://127.0.0.1:56321/auth/v1";
    static ECKey key;
    static HttpServer jwks;
    static NimbusJwtDecoder decoder;

    @BeforeAll
    static void serveKeys() throws Exception {
        key = new ECKeyGenerator(Curve.P_256).keyID("supabase-like").algorithm(JWSAlgorithm.ES256).generate();
        byte[] body = new JWKSet(key.toPublicJWK()).toString().getBytes(StandardCharsets.UTF_8);
        jwks = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        jwks.createContext("/auth/v1/.well-known/jwks.json", ex -> {
            ex.getResponseHeaders().add("Content-Type", "application/json");
            ex.sendResponseHeaders(200, body.length);
            ex.getResponseBody().write(body);
            ex.close();
        });
        jwks.start();
        String url = "http://127.0.0.1:" + jwks.getAddress().getPort() + "/auth/v1/.well-known/jwks.json";
        decoder = SecurityConfig.decoderFor(
                new AuthProperties(ISSUER, url, "authenticated", "vt.edu", Set.of("otp", "magiclink", "email/signup")));
    }

    @AfterAll
    static void stop() {
        jwks.stop(0);
    }

    @Test
    void acceptsAnEs256TokenShapedLikeSupabases() throws Exception {
        String token = sign(new ECDSASigner(key), JWSAlgorithm.ES256);
        assertThat(decoder.decode(token).getClaimAsString("email")).isEqualTo("hokie@vt.edu");
    }

    @Test
    void refusesASharedSecretToken() throws Exception {
        String token = sign(new MACSigner("x".repeat(64)), JWSAlgorithm.HS256);
        assertThatThrownBy(() -> decoder.decode(token)).isInstanceOf(JwtException.class);
    }

    @Test
    void refusesAnEs256TokenSignedByAnotherKey() throws Exception {
        ECKey impostor = new ECKeyGenerator(Curve.P_256).generate();
        String token = sign(new ECDSASigner(impostor), JWSAlgorithm.ES256);
        assertThatThrownBy(() -> decoder.decode(token)).isInstanceOf(JwtException.class);
    }

    private static String sign(JWSSigner signer, JWSAlgorithm alg) throws Exception {
        JWTClaimsSet claims = new JWTClaimsSet.Builder()
                .subject("6f1c2d3e-0000-4000-8000-000000000001")
                .issuer(ISSUER)
                .audience("authenticated")
                .claim("email", "hokie@vt.edu")
                .claim("is_anonymous", false)
                .claim("hh_email_confirmed", true)
                .claim("amr", List.of(Map.of("method", "otp", "timestamp", 1_795_843_017L)))
                .issueTime(new Date())
                .expirationTime(new Date(System.currentTimeMillis() + 3_600_000))
                .build();
        SignedJWT jwt = new SignedJWT(new JWSHeader.Builder(alg).keyID(key.getKeyID()).build(), claims);
        jwt.sign(signer);
        return jwt.serialize();
    }
}
