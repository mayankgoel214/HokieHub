package edu.vt.hokiehub.draft;

import edu.vt.hokiehub.common.ApiProblems;
import edu.vt.hokiehub.common.RateLimiter;
import edu.vt.hokiehub.identity.MemberService;
import edu.vt.hokiehub.listing.ListingService;
import edu.vt.hokiehub.photo.PhotoProcessor;
import edu.vt.hokiehub.photo.PhotoService;
import java.time.Duration;
import java.util.Map;
import java.util.concurrent.Semaphore;
import java.util.concurrent.TimeUnit;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

/**
 * A photo in, a suggested Market listing out (decision 17). Nothing is stored. The order: is it
 * on, is the student allowed, the daily limits, the same photo rebuild as an upload, then Claude,
 * then HokieHub's own rules over the answer. No database transaction is held while Claude thinks.
 */
@Service
public class DraftService {

    private static final Logger log = LoggerFactory.getLogger(DraftService.class);

    static final int PER_STUDENT_PER_DAY = 15;
    static final int ACROSS_HOKIEHUB_PER_DAY = 400;
    static final String FILL_IT_IN = "We could not tell what this is. Fill in the details yourself.";

    /** Each draft holds a call open for several seconds; four at once is plenty and caps the bill rate. */
    private final Semaphore inFlight = new Semaphore(4, true);

    private final ClaudeDrafter claude;
    private final PhotoService photos;
    private final MemberService members;
    private final RateLimiter limits;

    public DraftService(ClaudeDrafter claude, PhotoService photos, MemberService members, RateLimiter limits) {
        this.claude = claude;
        this.photos = photos;
        this.members = members;
        this.limits = limits;
    }

    public Draft draft(Jwt caller, MultipartFile file) {
        if (!claude.enabled()) {
            throw ApiProblems.offForToday("Drafting from a photo is not switched on. Fill in the details yourself.");
        }
        if (members.ensure(caller).isRestricted()) {
            throw ApiProblems.forbidden(ListingService.PAUSED);
        }
        PhotoProcessor.Processed photo = photos.clean(file); // refuses a non-photo before anything is counted or sent
        // Fail closed: if Redis is down these limits are all that stands between a loop and the bill.
        if (!limits.allowOrRefuse("draft", caller.getSubject(), PER_STUDENT_PER_DAY, Duration.ofDays(1))) {
            throw ApiProblems.tooFast("You have drafted a lot today. Fill this one in yourself, or try again tomorrow.");
        }
        if (!limits.allowOrRefuse("draft-all", "hokiehub", ACROSS_HOKIEHUB_PER_DAY, Duration.ofDays(1))) {
            throw ApiProblems.offForToday("Drafting is resting for today. Fill in the details yourself.");
        }
        boolean acquired = false;
        try {
            // Slot wait + one Claude call (no retry) stays well under the page's 45 second wait.
            acquired = inFlight.tryAcquire(5, TimeUnit.SECONDS);
            if (!acquired) {
                throw ApiProblems.busy("Lots of drafts right now. Try again in a minute, or fill it in yourself.");
            }
            return claude.suggest(photo.jpeg()).flatMap(DraftRules::tidy)
                    .orElseThrow(() -> ApiProblems.brokenRules(Map.of("file", FILL_IT_IN)));
        } catch (ClaudeDrafter.Unavailable e) {
            log.warn("Draft call to Claude failed", e.getCause()); // a bad key or model name shows up here
            throw ApiProblems.busy("Drafting is not working right now. Fill in the details yourself.");
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw ApiProblems.busy("Try again in a minute.");
        } finally {
            if (acquired) inFlight.release();
        }
    }
}
