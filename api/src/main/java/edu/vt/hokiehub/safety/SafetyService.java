package edu.vt.hokiehub.safety;

import edu.vt.hokiehub.common.ApiProblems;
import edu.vt.hokiehub.common.RateLimiter;
import edu.vt.hokiehub.identity.Member;
import edu.vt.hokiehub.identity.MemberService;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * Report and block (decision 13). The thresholds act without a moderator: three reports from
 * different students hold a listing or pause a person. One report per student per target, and at
 * most ten a day, so one person cannot reach a threshold alone.
 */
@Service
public class SafetyService {

    static final int THRESHOLD = 3;
    static final int REPORTS_PER_DAY = 10;
    static final String ALREADY_LISTING = "You already reported this listing. Thank you.";
    static final String ALREADY_PERSON = "You already reported this person. Thank you.";

    private final JdbcClient db;
    private final MemberService members;
    private final RateLimiter limits;
    private final TransactionTemplate tx;
    private final Clock clock;

    public SafetyService(JdbcClient db, MemberService members, RateLimiter limits, TransactionTemplate tx, Clock clock) {
        this.db = db;
        this.members = members;
        this.limits = limits;
        this.tx = tx;
        this.clock = clock;
    }

    public record Blocked(UUID id, String displayName, Instant blockedAt) {}

    /**
     * Checks that cost nothing come first (wrong target, already reported), then the daily limit in
     * Redis, outside any transaction (decision 12), then one short transaction that locks the
     * listing row, so reports arriving together are counted one after another and the third always
     * holds it (review finding: two at once could each count two).
     */
    public void reportListing(Jwt caller, UUID listingId, Reason reason, String note) {
        Member me = members.ensure(caller);
        UUID owner = db.sql("select owner_id from listings where id = ?").param(listingId).query(UUID.class).optional()
                .orElseThrow(() -> ApiProblems.notFound("That listing"));
        if (owner.equals(me.getId())) {
            throw ApiProblems.conflict("You cannot report your own listing.");
        }
        if (db.sql("select exists (select 1 from reports where reporter_id = ? and listing_id = ?)")
                .params(me.getId(), listingId).query(Boolean.class).single()) {
            throw ApiProblems.conflict(ALREADY_LISTING);
        }
        limit(me);
        tx.executeWithoutResult(status -> {
            db.sql("select id from listings where id = ? for update").param(listingId).query(UUID.class).single();
            int added = db.sql("""
                            insert into reports (id, reporter_id, listing_id, reason, note) values (?, ?, ?, ?, ?)
                            on conflict (reporter_id, listing_id) where listing_id is not null do nothing""")
                    .params(UUID.randomUUID(), me.getId(), listingId, reason.name(), clean(note)).update();
            if (added == 0) {
                throw ApiProblems.conflict(ALREADY_LISTING);
            }
            db.sql("""
                            update listings set held_at = ? where id = ? and held_at is null
                            and (select count(distinct reporter_id) from reports where listing_id = ?) >= ?""")
                    .params(now(), listingId, listingId, THRESHOLD).update();
        });
    }

    /**
     * Only someone who has chatted with a person can report them. Member ids are public (every
     * listing shows its owner's), so without this, three accounts could pause anyone at all.
     */
    public void reportMember(Jwt caller, UUID memberId, Reason reason, String note) {
        Member me = members.ensure(caller);
        if (memberId.equals(me.getId())) {
            throw ApiProblems.conflict("You cannot report yourself.");
        }
        exists(memberId);
        boolean talked = db.sql("""
                        select exists (select 1 from conversations
                        where (asker_id = ? and owner_id = ?) or (asker_id = ? and owner_id = ?))""")
                .params(me.getId(), memberId, memberId, me.getId()).query(Boolean.class).single();
        if (!talked) {
            throw ApiProblems.forbidden("You can report someone from a chat with them.");
        }
        if (db.sql("select exists (select 1 from reports where reporter_id = ? and member_id = ?)")
                .params(me.getId(), memberId).query(Boolean.class).single()) {
            throw ApiProblems.conflict(ALREADY_PERSON);
        }
        limit(me);
        tx.executeWithoutResult(status -> {
            db.sql("select id from members where id = ? for update").param(memberId).query(UUID.class).single();
            int added = db.sql("""
                            insert into reports (id, reporter_id, member_id, reason, note) values (?, ?, ?, ?, ?)
                            on conflict (reporter_id, member_id) where member_id is not null do nothing""")
                    .params(UUID.randomUUID(), me.getId(), memberId, reason.name(), clean(note)).update();
            if (added == 0) {
                throw ApiProblems.conflict(ALREADY_PERSON);
            }
            db.sql("""
                            update members set restricted_at = ? where id = ? and restricted_at is null
                            and (select count(distinct reporter_id) from reports where member_id = ?) >= ?""")
                    .params(now(), memberId, memberId, THRESHOLD).update();
        });
    }

    @Transactional
    public void block(Jwt caller, UUID memberId) {
        Member me = members.ensure(caller);
        if (memberId.equals(me.getId())) {
            throw ApiProblems.conflict("You cannot block yourself.");
        }
        exists(memberId);
        db.sql("insert into blocks (blocker_id, blocked_id) values (?, ?) on conflict do nothing")
                .params(me.getId(), memberId).update();
    }

    @Transactional
    public void unblock(Jwt caller, UUID memberId) {
        db.sql("delete from blocks where blocker_id = ? and blocked_id = ?")
                .params(UUID.fromString(caller.getSubject()), memberId).update();
    }

    @Transactional(readOnly = true)
    public List<Blocked> blocks(Jwt caller) {
        return db.sql("""
                        select m.id, m.display_name, b.created_at from blocks b join members m on m.id = b.blocked_id
                        where b.blocker_id = ? order by b.created_at desc""")
                .param(UUID.fromString(caller.getSubject()))
                .query((rs, i) -> new Blocked(rs.getObject(1, UUID.class), rs.getString(2), rs.getTimestamp(3).toInstant()))
                .list();
    }

    /** Has either of these two blocked the other? Asked before every new chat and message. */
    public boolean blockedEitherWay(UUID a, UUID b) {
        return db.sql("""
                        select exists (select 1 from blocks
                        where (blocker_id = ? and blocked_id = ?) or (blocker_id = ? and blocked_id = ?))""")
                .params(a, b, b, a).query(Boolean.class).single();
    }

    /** Everyone this member has blocked, to leave their chats out of the list. */
    public Set<UUID> blockedBy(UUID memberId) {
        return new HashSet<>(db.sql("select blocked_id from blocks where blocker_id = ?").param(memberId).query(UUID.class).list());
    }

    /** The Postgres driver binds OffsetDateTime, not Instant. */
    private OffsetDateTime now() {
        return clock.instant().atOffset(ZoneOffset.UTC);
    }

    private void limit(Member me) {
        if (!limits.allow("report", me.getId().toString(), REPORTS_PER_DAY, Duration.ofDays(1))) {
            throw ApiProblems.tooFast("You have sent a lot of reports today. Thank you; try again tomorrow.");
        }
    }

    private void exists(UUID memberId) {
        if (!db.sql("select exists (select 1 from members where id = ?)").param(memberId).query(Boolean.class).single()) {
            throw ApiProblems.notFound("That person");
        }
    }

    private static String clean(String note) {
        return note == null ? "" : note.replace(String.valueOf((char) 0), "").strip();
    }
}
