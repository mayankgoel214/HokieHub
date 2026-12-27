package edu.vt.hokiehub.identity;

import java.util.Collection;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.regex.Pattern;
import org.springframework.security.oauth2.core.OAuth2Error;
import org.springframework.security.oauth2.core.OAuth2TokenValidator;
import org.springframework.security.oauth2.core.OAuth2TokenValidatorResult;
import org.springframework.security.oauth2.jwt.Jwt;

/**
 * Only a person who proved they control a Virginia Tech inbox is a member.
 *
 * <p>Four checks, all on claims Supabase signs: the email is exactly {@code local@vt.edu} (no
 * subdomains, no lookalikes, no +tags: one inbox is one member), the session is not anonymous, at least one authentication method in
 * {@code amr} sends a code or link to the inbox (a password alone proves nothing, v1's hole), and
 * {@code hh_email_confirmed} is true. That last claim comes from HokieHub's access-token hook
 * (supabase/migrations), because {@code amr} records how someone signed in, not that the address
 * now in the token was proven, which matters if an email change ever skipped confirmation.
 */
public final class VtMemberTokenValidator implements OAuth2TokenValidator<Jwt> {

    private static final OAuth2Error NOT_A_MEMBER = new OAuth2Error(
            "invalid_token", "Sign in with a confirmed @vt.edu address.", null);

    private final Pattern emailPattern;
    private final Set<String> inboxProvingMethods;

    public VtMemberTokenValidator(String emailDomain, Set<String> inboxProvingMethods) {
        this.emailPattern = Pattern.compile("^[a-z0-9][a-z0-9._-]*@" + Pattern.quote(emailDomain.toLowerCase(Locale.ROOT)) + "$");
        this.inboxProvingMethods = Set.copyOf(inboxProvingMethods);
    }

    @Override
    public OAuth2TokenValidatorResult validate(Jwt jwt) {
        String email = jwt.getClaimAsString("email");
        if (email == null || !emailPattern.matcher(email.toLowerCase(Locale.ROOT)).matches()) {
            return OAuth2TokenValidatorResult.failure(NOT_A_MEMBER);
        }
        if (Boolean.TRUE.equals(jwt.getClaim("is_anonymous"))) {
            return OAuth2TokenValidatorResult.failure(NOT_A_MEMBER);
        }
        if (!Boolean.TRUE.equals(jwt.getClaim("hh_email_confirmed"))) {
            return OAuth2TokenValidatorResult.failure(NOT_A_MEMBER);
        }
        if (!provedTheInbox(jwt.getClaim("amr"))) {
            return OAuth2TokenValidatorResult.failure(NOT_A_MEMBER);
        }
        return OAuth2TokenValidatorResult.success();
    }

    private boolean provedTheInbox(Object amr) {
        if (!(amr instanceof Collection<?> entries)) {
            return false;
        }
        return entries.stream()
                .filter(Map.class::isInstance)
                .map(entry -> ((Map<?, ?>) entry).get("method"))
                .anyMatch(method -> method instanceof String m && inboxProvingMethods.contains(m));
    }
}
