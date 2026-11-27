package edu.vt.hokiehub.identity;

import edu.vt.hokiehub.common.ApiProblems;
import java.util.Locale;
import java.util.UUID;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class MemberService {

    private final MemberRepository members;

    public MemberService(MemberRepository members) {
        this.members = members;
    }

    /** The token already passed VtMemberTokenValidator, so the email is a confirmed VT address. */
    @Transactional
    public Member ensure(Jwt jwt) {
        UUID id = UUID.fromString(jwt.getSubject());
        String email = jwt.getClaimAsString("email").toLowerCase(Locale.ROOT);
        if (members.emailHeldByAnother(email, id)) {
            // A Supabase account deleted and re-created gets a new id for the same address. Merging
            // would hand the old account's listings to whoever holds the new one, so refuse plainly.
            throw ApiProblems.conflict("This @vt.edu address belongs to an earlier HokieHub account. Contact support to move it.");
        }
        members.upsert(id, email, defaultName(email));
        return members.findById(id).orElseThrow();
    }

    /** "jane.doe@vt.edu" becomes "Jane D." until the member picks a name. */
    static String defaultName(String email) {
        String local = email.substring(0, email.indexOf('@'));
        String[] parts = local.split("[._-]+");
        String first = capitalise(parts[0]);
        if (parts.length > 1 && !parts[parts.length - 1].isEmpty()) {
            String last = parts[parts.length - 1];
            if (Character.isLetter(last.charAt(0))) {
                return first + " " + Character.toUpperCase(last.charAt(0)) + ".";
            }
        }
        return first;
    }

    private static String capitalise(String s) {
        if (s.isEmpty()) return "Hokie";
        String letters = s.replaceAll("[0-9]+$", "");
        if (letters.isEmpty()) letters = s;
        return Character.toUpperCase(letters.charAt(0)) + letters.substring(1);
    }
}
