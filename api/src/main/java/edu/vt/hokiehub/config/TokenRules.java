package edu.vt.hokiehub.config;

import edu.vt.hokiehub.identity.VtMemberTokenValidator;
import org.springframework.security.oauth2.core.DelegatingOAuth2TokenValidator;
import org.springframework.security.oauth2.core.OAuth2TokenValidator;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtClaimNames;
import org.springframework.security.oauth2.jwt.JwtClaimValidator;
import org.springframework.security.oauth2.jwt.JwtValidators;

/** Every rule a token must pass. Tests build their decoder from this too, so they test the real rules. */
public final class TokenRules {

    private TokenRules() {}

    public static OAuth2TokenValidator<Jwt> forProperties(AuthProperties auth) {
        return new DelegatingOAuth2TokenValidator<>(
                JwtValidators.createDefaultWithIssuer(auth.issuer()),
                new JwtClaimValidator<java.util.List<String>>(JwtClaimNames.AUD, aud -> aud != null && aud.contains(auth.audience())),
                new VtMemberTokenValidator(auth.emailDomain(), auth.inboxProvingMethods()));
    }
}
