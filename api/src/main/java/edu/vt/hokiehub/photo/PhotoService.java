package edu.vt.hokiehub.photo;

import edu.vt.hokiehub.common.ApiProblems;
import edu.vt.hokiehub.common.RateLimiter;
import edu.vt.hokiehub.listing.Listing;
import edu.vt.hokiehub.listing.ListingService;
import edu.vt.hokiehub.listing.ListingView;
import edu.vt.hokiehub.listing.Status;
import java.io.IOException;
import java.time.Duration;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.Semaphore;
import java.util.concurrent.TimeUnit;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.multipart.MultipartFile;

/**
 * Adding and removing listing photos (decision 16). The order of an upload: cheap checks first
 * (whose listing, is it open, is there room), then the daily limit in Redis and the image work,
 * both outside any transaction, then the file into storage, then one short transaction that
 * re-checks under a row lock and saves the row. If that last step fails, the file is removed.
 */
@Service
public class PhotoService {

    static final int MAX_PHOTOS = 6;
    static final long MAX_BYTES = 5L * 1024 * 1024;
    static final int UPLOADS_PER_DAY = 60;
    /** Decoding is the one memory-heavy step; two at a time keeps a burst of uploads from exhausting the heap. */
    private final Semaphore decoding = new Semaphore(2, true);

    private final ListingService listings;
    private final PhotoProcessor processor;
    private final PhotoStore store;
    private final RateLimiter limits;
    private final TransactionTemplate tx;
    private final JdbcClient db;

    public PhotoService(ListingService listings, PhotoProcessor processor, PhotoStore store, RateLimiter limits,
            TransactionTemplate tx, JdbcClient db) {
        this.listings = listings;
        this.processor = processor;
        this.store = store;
        this.limits = limits;
        this.tx = tx;
        this.db = db;
    }

    public ListingView.Photo add(Jwt caller, UUID listingId, MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw ApiProblems.brokenRules(Map.of("file", "Choose a photo."));
        }
        if (file.getSize() > MAX_BYTES) {
            throw ApiProblems.tooLarge("A photo can be up to 5 MB.");
        }
        tx.executeWithoutResult(s -> roomFor(caller, listingId));
        if (!limits.allow("photo", caller.getSubject(), UPLOADS_PER_DAY, Duration.ofDays(1))) {
            throw ApiProblems.tooFast("You have added a lot of photos today. Try again tomorrow.");
        }
        PhotoProcessor.Processed photo = decode(file);
        // A fresh random key: never the phone's file name, and a URL nobody can guess.
        String key = "listings/" + listingId + "/" + UUID.randomUUID() + ".jpg";
        store.put(key, photo.jpeg());
        try {
            return tx.execute(s -> {
                roomFor(caller, listingId); // again, under the lock: two uploads at once cannot make seven
                UUID id = UUID.randomUUID();
                db.sql("""
                                insert into listing_photos (id, listing_id, position, object_key, width, height)
                                values (?, ?, (select coalesce(max(position), -1) + 1 from listing_photos where listing_id = ?), ?, ?, ?)""")
                        .params(id, listingId, listingId, key, photo.width(), photo.height()).update();
                return new ListingView.Photo(id, store.urlOf(key), photo.width(), photo.height());
            });
        } catch (RuntimeException e) {
            store.deleteQuietly(key);
            throw e;
        }
    }

    /**
     * The same checks and rebuild an upload gets, for a photo that is not being stored: drafting a
     * listing from it (decision 17) sends only this clean JPEG out of HokieHub.
     */
    public PhotoProcessor.Processed clean(MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw ApiProblems.brokenRules(Map.of("file", "Choose a photo."));
        }
        if (file.getSize() > MAX_BYTES) {
            throw ApiProblems.tooLarge("A photo can be up to 5 MB.");
        }
        return decode(file);
    }

    private PhotoProcessor.Processed decode(MultipartFile file) {
        boolean acquired = false;
        try {
            acquired = decoding.tryAcquire(15, TimeUnit.SECONDS);
            if (!acquired) {
                throw ApiProblems.busy("Lots of photos are arriving right now. Try again in a minute.");
            }
            return processor.process(file.getBytes());
        } catch (PhotoProcessor.NotAPhoto e) {
            throw ApiProblems.brokenRules(Map.of("file", e.getMessage()));
        } catch (IOException e) {
            throw ApiProblems.brokenRules(Map.of("file", "That upload did not arrive whole. Try again."));
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw ApiProblems.busy("Try again in a minute.");
        } finally {
            if (acquired) decoding.release();
        }
    }

    public void remove(Jwt caller, UUID listingId, UUID photoId) {
        String key = tx.execute(s -> {
            Listing listing = lockedAndOwned(caller, listingId);
            if (listing.isHeld()) {
                throw ApiProblems.conflict(UNDER_REVIEW);
            }
            return db.sql("delete from listing_photos where id = ? and listing_id = ? returning object_key")
                    .params(photoId, listingId).query(String.class).optional()
                    .orElseThrow(() -> ApiProblems.notFound("That photo"));
        });
        store.deleteQuietly(key); // after the commit: a failed delete leaves an unlisted file, never a broken listing
    }

    static final String UNDER_REVIEW = "This listing is being reviewed after reports, so its photos cannot change for now.";

    /**
     * Locks the listing row first, so the status, hold and photo count read next cannot change
     * underneath (review finding), then checks ownership through ListingService, the one check
     * every change uses. A missing listing locks nothing and gets its 404 from owned().
     */
    private Listing lockedAndOwned(Jwt caller, UUID listingId) {
        db.sql("select id from listings where id = ? for update").param(listingId).query(UUID.class).optional();
        return listings.owned(caller, listingId);
    }

    /** Room for one more photo on a listing this caller owns, checked under the row lock. */
    private void roomFor(Jwt caller, UUID listingId) {
        Listing listing = lockedAndOwned(caller, listingId);
        if (listing.isHeld()) {
            throw ApiProblems.conflict(UNDER_REVIEW);
        }
        if (listing.getOwner().isRestricted()) {
            throw ApiProblems.forbidden(ListingService.PAUSED);
        }
        if (listing.getStatus() == Status.CLOSED) {
            throw ApiProblems.conflict("This listing is closed, so it takes no new photos.");
        }
        int count = db.sql("select count(*) from listing_photos where listing_id = ?").param(listingId).query(Integer.class).single();
        if (count >= MAX_PHOTOS) {
            throw ApiProblems.conflict("A listing can have up to " + MAX_PHOTOS + " photos. Remove one to add another.");
        }
    }
}
