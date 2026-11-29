package edu.vt.hokiehub.moderation;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** Every endpoint needs a member token, and ModerationService refuses anyone not in moderators. */
@RestController
public class ModerationController {

    private final ModerationService moderation;

    public ModerationController(ModerationService moderation) {
        this.moderation = moderation;
    }

    /** Written down with every decision, so decisions stay consistent and can be checked later. */
    public record Decision(@NotBlank @Size(max = 500) String reason) {}

    @GetMapping("/api/moderation/queue")
    public ModerationService.Queue queue(@AuthenticationPrincipal Jwt jwt) {
        return moderation.queue(jwt);
    }

    @GetMapping("/api/moderation/log")
    public List<ModerationService.Entry> log(@AuthenticationPrincipal Jwt jwt) {
        return moderation.log(jwt);
    }

    @PostMapping("/api/moderation/listings/{id}/release")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void release(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id, @Valid @RequestBody Decision d) {
        moderation.releaseListing(jwt, id, d.reason());
    }

    @PostMapping("/api/moderation/listings/{id}/close")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void close(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id, @Valid @RequestBody Decision d) {
        moderation.closeListing(jwt, id, d.reason());
    }

    @PostMapping("/api/moderation/members/{id}/lift")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void lift(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id, @Valid @RequestBody Decision d) {
        moderation.liftPause(jwt, id, d.reason());
    }

    @PostMapping("/api/moderation/members/{id}/uphold")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void uphold(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id, @Valid @RequestBody Decision d) {
        moderation.upholdPause(jwt, id, d.reason());
    }
}
