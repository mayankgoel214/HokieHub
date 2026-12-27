package edu.vt.hokiehub.listing;

import edu.vt.hokiehub.common.ApiProblems;
import edu.vt.hokiehub.common.RateLimiter;
import edu.vt.hokiehub.identity.Member;
import edu.vt.hokiehub.identity.MemberService;
import edu.vt.hokiehub.photo.PhotoStore;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

@Service
public class ListingService {

    static final int MAX_PAGE_SIZE = 50;
    /** Enough for a whole move-out sale; a spammer stops at the twenty-first. */
    static final int LISTINGS_PER_DAY = 20;
    /** Game days and sublet end dates are Blacksburg dates, so "today" is Blacksburg's today. */
    static final ZoneId CAMPUS = ZoneId.of("America/New_York");
    public static final String PAUSED =
            "Your account is paused after reports from other students. Write to the HokieHub team to review it.";
    /** Nobody scrolls 200 pages; the cap also keeps page * size far from int overflow. */
    static final int MAX_PAGE = 200;
    static final int MAX_SEARCH = 100;

    private final ListingRepository listings;
    private final MemberService members;
    private final ListingRules rules;
    private final Clock clock;
    private final RateLimiter limits;
    private final TransactionTemplate tx;
    private final PhotoStore photos;

    public ListingService(ListingRepository listings, MemberService members, ListingRules rules, Clock clock,
            RateLimiter limits, TransactionTemplate tx, PhotoStore photos) {
        this.photos = photos;
        this.listings = listings;
        this.members = members;
        this.rules = rules;
        this.clock = clock;
        this.limits = limits;
        this.tx = tx;
    }

    /**
     * Rules first, then the daily limit (in Redis, outside the transaction, so a slow Redis never
     * holds a database connection), then the save.
     */
    public ListingView post(Jwt caller, ListingDraft draft) {
        Map<String, String> errors = rules.check(draft);
        if (!errors.isEmpty()) {
            throw ApiProblems.brokenRules(errors);
        }
        if (!limits.allow("listing", caller.getSubject(), LISTINGS_PER_DAY, Duration.ofDays(1))) {
            throw ApiProblems.tooFast("You have posted a lot today. Try again tomorrow.");
        }
        return tx.execute(status -> {
            Member owner = members.ensure(caller);
            if (owner.isRestricted()) {
                throw ApiProblems.forbidden(PAUSED);
            }
            Listing listing = switch (draft) {
                case ListingDraft.SubletDraft d -> new Sublet(owner, d, clock.instant());
                case ListingDraft.TicketDraft d -> new Ticket(owner, d, clock.instant());
                case ListingDraft.RideDraft d -> new Ride(owner, d, clock.instant());
                case ListingDraft.ItemDraft d -> new Item(owner, d, clock.instant());
            };
            listing.refreshSearchWords();
            return ListingView.of(listings.save(listing), photos);
        });
    }

    @Transactional(readOnly = true)
    public List<ListingView> feed(Kind kind, String query, int page, int size) {
        int limit = Math.clamp(size, 1, MAX_PAGE_SIZE);
        int offset = Math.clamp(page, 0, MAX_PAGE) * limit;
        String q = searchWords(query);
        Instant now = clock.instant();
        List<UUID> ids = listings.findFeedIds(kind == null ? null : kind.name(), q,
                now.atOffset(ZoneOffset.UTC), LocalDate.ofInstant(now, CAMPUS), limit, offset);
        if (ids.isEmpty()) {
            return List.of();
        }
        Map<UUID, Integer> order = new HashMap<>();
        for (int i = 0; i < ids.size(); i++) order.put(ids.get(i), i);
        return listings.findWithOwnerByIdIn(ids).stream()
                .sorted(Comparator.comparing(l -> order.get(l.getId())))
                .map(l -> ListingView.of(l, photos))
                .toList();
    }

    /** Open to anyone, so tidied: Postgres answers a null byte with an error, and nobody searches for a page of text. */
    private static String searchWords(String query) {
        String q = ListingDraft.clean(query);
        if (q == null || q.isEmpty()) return null;
        return q.length() > MAX_SEARCH ? q.substring(0, MAX_SEARCH) : q;
    }

    @Transactional(readOnly = true)
    public ListingView get(UUID id) {
        return listings.findWithOwnerByIdIn(List.of(id)).stream()
                .filter(l -> !l.isHeld() && !l.getOwner().isRestricted()) // held, or a paused owner: gone for everyone else
                .findFirst()
                .map(l -> ListingView.of(l, photos))
                .orElseThrow(() -> ApiProblems.notFound("That listing"));
    }

    @Transactional(readOnly = true)
    public List<ListingView> mine(Jwt caller) {
        return listings.findByOwner(UUID.fromString(caller.getSubject())).stream().map(l -> ListingView.of(l, photos)).toList();
    }

    @Transactional
    public ListingView changeStatus(Jwt caller, UUID id, Status target) {
        Listing listing = owned(caller, id);
        if (!listing.getStatus().canMoveTo(target)) {
            throw ApiProblems.conflict("A listing that is " + listing.getStatus().name().toLowerCase()
                    + " cannot become " + target.name().toLowerCase() + ".");
        }
        listing.moveTo(target, clock.instant());
        return ListingView.of(listing, photos);
    }

    /**
     * A reported listing cannot be deleted: deleting would erase the reports and let the owner
     * repost with a clean count (review finding). Closing it is always allowed.
     */
    @Transactional
    public void delete(Jwt caller, UUID id) {
        listings.lock(id); // an upload finishing now waits, so its file is in photoKeys below (review finding)
        Listing listing = owned(caller, id);
        if (listings.hasReports(id)) {
            throw ApiProblems.conflict("This listing has been reported, so it cannot be deleted. Mark it closed instead.");
        }
        photos.deleteAfterCommit(listings.photoKeys(id)); // the rows go with the listing; the files go after commit
        listings.delete(listing);
    }

    /** The one ownership check every change goes through, photos included. Call inside a transaction. */
    public Listing owned(Jwt caller, UUID id) {
        Listing listing = listings.findById(id).orElseThrow(() -> ApiProblems.notFound("That listing"));
        if (!listing.isOwnedBy(UUID.fromString(caller.getSubject()))) {
            throw ApiProblems.notYours();
        }
        return listing;
    }
}
