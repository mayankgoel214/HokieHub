package edu.vt.hokiehub.listing;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/**
 * Browsing is public so the feed can be seen before signing in (and by reviewers outside VT).
 * Posting, changing and messaging need a member token.
 */
@RestController
public class ListingController {

    private final ListingService service;

    public ListingController(ListingService service) {
        this.service = service;
    }

    @GetMapping("/api/public/listings")
    public List<ListingView> feed(
            @RequestParam(required = false) Kind kind,
            @RequestParam(required = false) String q,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return service.feed(kind, q, page, size);
    }

    @GetMapping("/api/public/listings/{id}")
    public ListingView one(@PathVariable UUID id) {
        return service.get(id);
    }

    @GetMapping("/api/listings/mine")
    public List<ListingView> mine(@AuthenticationPrincipal Jwt jwt) {
        return service.mine(jwt);
    }

    @PostMapping("/api/listings")
    @ResponseStatus(HttpStatus.CREATED)
    public ListingView post(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody ListingDraft draft) {
        return service.post(jwt, draft);
    }

    public record StatusChange(@NotNull Status status) {}

    @PatchMapping("/api/listings/{id}/status")
    public ListingView status(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id, @Valid @RequestBody StatusChange change) {
        return service.changeStatus(jwt, id, change.status());
    }

    @DeleteMapping("/api/listings/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id) {
        service.delete(jwt, id);
    }
}
