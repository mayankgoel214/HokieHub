package edu.vt.hokiehub.moderation;

import edu.vt.hokiehub.common.ApiProblems;
import edu.vt.hokiehub.photo.PhotoStore;
import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * The person who reviews what the report thresholds did (decision 13). Moderators are added with
 * SQL only. Every decision needs a written reason and lands in moderation_log, which the database
 * refuses to change afterwards. Reporters stay anonymous, even to moderators.
 */
@Service
public class ModerationService {

    enum Action { RELEASE_LISTING, CLOSE_LISTING, LIFT_PAUSE, UPHOLD_PAUSE }

    public record Report(String reason, String note, Instant createdAt) {}
    public record Person(UUID id, String displayName, Instant memberSince) {}
    public record HeldListing(UUID id, String title, String kind, String status, String body, int priceCents, Instant heldAt, Person owner, List<Report> reports, List<String> photos) {}
    public record PausedMember(UUID id, String displayName, Instant memberSince, Instant pausedAt, List<Report> reports) {}
    public record Queue(List<HeldListing> listings, List<PausedMember> members) {}
    public record Entry(String action, String target, String reason, String moderator, Instant createdAt) {}

    static final int LOG_LIMIT = 100;

    private final JdbcClient db;
    private final PhotoStore store;

    public ModerationService(JdbcClient db, PhotoStore store) {
        this.db = db;
        this.store = store;
    }

    public boolean isModerator(UUID memberId) {
        // A moderator paused by reports loses the role until someone else reviews them.
        return db.sql("""
                        select exists (select 1 from moderators d join members m on m.id = d.member_id
                        where d.member_id = ? and m.restricted_at is null)""")
                .param(memberId).query(Boolean.class).single();
    }

    /** Open cases, oldest first: held listings, and paused people nobody has reviewed since the pause. */
    @Transactional(readOnly = true)
    public Queue queue(Jwt caller) {
        UUID me = moderator(caller); // their own cases are left out: the notes could reveal who reported them
        Map<UUID, List<Report>> listingReports = reports("""
                select r.listing_id, r.reason, r.note, r.created_at from reports r join listings l on l.id = r.listing_id
                where l.held_at is not null and r.created_at > coalesce(l.reviewed_at, '-infinity')
                order by r.created_at""", me);
        // A report is often about a photo, so the moderator sees them. Photos freeze while held.
        Map<UUID, List<String>> photoUrls = new LinkedHashMap<>();
        db.sql("""
                select p.listing_id, p.object_key from listing_photos p join listings l on l.id = p.listing_id
                where l.held_at is not null order by p.listing_id, p.position""")
                .query(rs -> {
                    photoUrls.computeIfAbsent(rs.getObject(1, UUID.class), k -> new ArrayList<>()).add(store.urlOf(rs.getString(2)));
                });
        List<HeldListing> listings = db.sql("""
                        select l.id, l.title, l.kind, l.status, l.body, l.price_cents, l.held_at, m.id, m.display_name, m.joined_at
                        from listings l join members m on m.id = l.owner_id
                        where l.held_at is not null and l.owner_id <> ? order by l.held_at""")
                .param(me)
                .query((rs, i) -> new HeldListing(rs.getObject(1, UUID.class), rs.getString(2), rs.getString(3), rs.getString(4), rs.getString(5),
                        rs.getInt(6), rs.getTimestamp(7).toInstant(),
                        new Person(rs.getObject(8, UUID.class), rs.getString(9), rs.getTimestamp(10).toInstant()),
                        listingReports.getOrDefault(rs.getObject(1, UUID.class), List.of()),
                        photoUrls.getOrDefault(rs.getObject(1, UUID.class), List.of())))
                .list();
        Map<UUID, List<Report>> memberReports = reports("""
                select r.member_id, r.reason, r.note, r.created_at from reports r join members m on m.id = r.member_id
                where m.restricted_at is not null and r.created_at > coalesce(m.reviewed_at, '-infinity')
                order by r.created_at""", me);
        List<PausedMember> members = db.sql("""
                        select id, display_name, joined_at, restricted_at from members
                        where restricted_at is not null and (reviewed_at is null or reviewed_at < restricted_at) and id <> ?
                        order by restricted_at""")
                .param(me)
                .query((rs, i) -> new PausedMember(rs.getObject(1, UUID.class), rs.getString(2), rs.getTimestamp(3).toInstant(),
                        rs.getTimestamp(4).toInstant(), memberReports.getOrDefault(rs.getObject(1, UUID.class), List.of())))
                .list();
        return new Queue(listings, members);
    }

    /** The reports were wrong: back on the feed. Old reports are spent (reviewed_at). */
    @Transactional
    public void releaseListing(Jwt caller, UUID listingId, String reason) {
        UUID me = moderator(caller);
        String title = heldListing(me, listingId);
        db.sql("update listings set held_at = null, reviewed_at = now() where id = ?").param(listingId).update();
        log(me, Action.RELEASE_LISTING, listingId, null, title, reason);
    }

    /** The reports were right: closed for good, never back on the feed. */
    @Transactional
    public void closeListing(Jwt caller, UUID listingId, String reason) {
        UUID me = moderator(caller);
        String title = heldListing(me, listingId);
        db.sql("update listings set status = 'CLOSED', held_at = null, reviewed_at = now() where id = ?").param(listingId).update();
        log(me, Action.CLOSE_LISTING, listingId, null, title, reason);
    }

    @Transactional
    public void liftPause(Jwt caller, UUID memberId, String reason) {
        UUID me = moderator(caller);
        String name = pausedMember(me, memberId);
        db.sql("update members set restricted_at = null, reviewed_at = now() where id = ?").param(memberId).update();
        log(me, Action.LIFT_PAUSE, null, memberId, name, reason);
    }

    /** The pause stands; the case leaves the queue. */
    @Transactional
    public void upholdPause(Jwt caller, UUID memberId, String reason) {
        UUID me = moderator(caller);
        String name = pausedMember(me, memberId);
        db.sql("update members set reviewed_at = now() where id = ?").param(memberId).update();
        log(me, Action.UPHOLD_PAUSE, null, memberId, name, reason);
    }

    @Transactional(readOnly = true)
    public List<Entry> log(Jwt caller) {
        moderator(caller);
        return db.sql("""
                        select g.action, g.target, g.reason, coalesce(m.display_name, 'Former moderator'), g.created_at
                        from moderation_log g left join members m on m.id = g.moderator_id
                        order by g.created_at desc limit ?""")
                .param(LOG_LIMIT)
                .query((rs, i) -> new Entry(rs.getString(1), rs.getString(2), rs.getString(3), rs.getString(4), rs.getTimestamp(5).toInstant()))
                .list();
    }

    /** The one gate every endpoint here goes through. */
    private UUID moderator(Jwt caller) {
        UUID me = UUID.fromString(caller.getSubject());
        if (!isModerator(me)) {
            throw ApiProblems.forbidden("Only HokieHub moderators can see this.");
        }
        return me;
    }

    /** Locks the row, so two moderators deciding at once are taken one after the other. */
    private String heldListing(UUID me, UUID listingId) {
        record Row(String title, UUID owner, boolean held) {}
        Row row = db.sql("select title, owner_id, held_at is not null from listings where id = ? for update").param(listingId)
                .query((rs, i) -> new Row(rs.getString(1), rs.getObject(2, UUID.class), rs.getBoolean(3))).optional()
                .orElseThrow(() -> ApiProblems.notFound("That listing"));
        if (row.owner().equals(me)) {
            throw ApiProblems.conflict("Another moderator has to decide about your own listing.");
        }
        if (!row.held()) {
            throw ApiProblems.conflict("This listing is not held. Someone may have decided it already.");
        }
        return row.title();
    }

    private String pausedMember(UUID me, UUID memberId) {
        if (memberId.equals(me)) {
            throw ApiProblems.conflict("Another moderator has to decide about your own account.");
        }
        record Row(String name, boolean paused, boolean decided) {}
        Row row = db.sql("""
                        select display_name, restricted_at is not null, reviewed_at is not null and reviewed_at >= restricted_at
                        from members where id = ? for update""").param(memberId)
                .query((rs, i) -> new Row(rs.getString(1), rs.getBoolean(2), rs.getBoolean(3))).optional()
                .orElseThrow(() -> ApiProblems.notFound("That person"));
        if (!row.paused() || row.decided()) {
            throw ApiProblems.conflict("This case is already decided. Refresh the page.");
        }
        return row.name();
    }

    private void log(UUID me, Action action, UUID listingId, UUID memberId, String target, String reason) {
        db.sql("insert into moderation_log (id, moderator_id, action, listing_id, member_id, target, reason) values (?, ?, ?, ?, ?, ?, ?)")
                .params(UUID.randomUUID(), me, action.name(), listingId, memberId, target, reason.strip()).update();
    }

    private Map<UUID, List<Report>> reports(String sql, UUID me) {
        Map<UUID, List<Report>> byTarget = new LinkedHashMap<>();
        db.sql(sql).query(rs -> {
            if (me.equals(rs.getObject(1, UUID.class))) return; // never needed: their own case is not listed
            byTarget.computeIfAbsent(rs.getObject(1, UUID.class), k -> new ArrayList<>())
                    .add(new Report(rs.getString(2), rs.getString(3), rs.getTimestamp(4).toInstant()));
        });
        return byTarget;
    }
}
