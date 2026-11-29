package edu.vt.hokiehub.draft;

import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api/drafts")
public class DraftController {

    private final DraftService drafts;

    public DraftController(DraftService drafts) {
        this.drafts = drafts;
    }

    /** A suggestion only: it creates nothing, so it is a POST that returns 200, not 201. */
    @PostMapping(consumes = "multipart/form-data")
    public Draft draft(@AuthenticationPrincipal Jwt caller, @RequestParam(value = "file", required = false) MultipartFile file) {
        return drafts.draft(caller, file);
    }
}
