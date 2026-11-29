package edu.vt.hokiehub.safety;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** Every endpoint here needs a member token. */
@RestController
public class SafetyController {

    private final SafetyService safety;

    public SafetyController(SafetyService safety) {
        this.safety = safety;
    }

    public record NewReport(@NotNull Reason reason, @Size(max = 500) String note) {}

    @PostMapping("/api/listings/{id}/report")
    @ResponseStatus(HttpStatus.CREATED)
    public void reportListing(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id, @Valid @RequestBody NewReport report) {
        safety.reportListing(jwt, id, report.reason(), report.note());
    }

    @PostMapping("/api/members/{id}/report")
    @ResponseStatus(HttpStatus.CREATED)
    public void reportMember(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id, @Valid @RequestBody NewReport report) {
        safety.reportMember(jwt, id, report.reason(), report.note());
    }

    @PutMapping("/api/members/{id}/block")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void block(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id) {
        safety.block(jwt, id);
    }

    @DeleteMapping("/api/members/{id}/block")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void unblock(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id) {
        safety.unblock(jwt, id);
    }

    @GetMapping("/api/blocks")
    public List<SafetyService.Blocked> blocks(@AuthenticationPrincipal Jwt jwt) {
        return safety.blocks(jwt);
    }
}
