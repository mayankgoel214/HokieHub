package edu.vt.hokiehub.identity;

import edu.vt.hokiehub.draft.ClaudeDrafter;
import edu.vt.hokiehub.moderation.ModerationService;
import java.time.Instant;
import java.util.UUID;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/me")
public class MeController {

    private final MemberService members;
    private final ModerationService moderation;
    private final ClaudeDrafter drafter;

    public MeController(MemberService members, ModerationService moderation, ClaudeDrafter drafter) {
        this.members = members;
        this.moderation = moderation;
        this.drafter = drafter;
    }

    /**
     * paused: three students reported this person (decision 13), so they cannot post or start chats.
     * drafting: the "start from a photo" button can be shown (decision 17).
     */
    public record MeResponse(UUID id, String email, String displayName, Instant joinedAt, boolean paused, boolean moderator, boolean drafting) {}

    @GetMapping
    public MeResponse me(@AuthenticationPrincipal Jwt jwt) {
        Member m = members.ensure(jwt);
        return new MeResponse(m.getId(), m.getEmail(), m.getDisplayName(), m.getJoinedAt(), m.isRestricted(), moderation.isModerator(m.getId()),
                drafter.enabled() && !m.isRestricted());
    }
}
