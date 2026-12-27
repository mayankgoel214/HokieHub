package edu.vt.hokiehub.common;

import java.time.Clock;
import java.time.LocalDate;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;

/**
 * Daily limits that protect a bill. Counted in Postgres so they survive a restart, and refused
 * when the count cannot be read: a missed draft is better than an unlimited one. Everyday limits
 * on chats and posts stay in {@link RateLimiter}.
 */
@Component
public class SpendLimits {

    private static final Logger log = LoggerFactory.getLogger(SpendLimits.class);

    private final JdbcClient db;
    private final Clock clock;

    public SpendLimits(JdbcClient db, Clock clock) {
        this.db = db;
        this.clock = clock;
    }

    /** True when this use is within today's limit; counts it either way. One statement, so uses at the same moment cannot slip past. */
    public boolean allowToday(String bucket, String who, int limit) {
        LocalDate today = LocalDate.now(clock);
        try {
            int used = db.sql("""
                            insert into spend_counts (day, bucket, who, used) values (?, ?, ?, 1)
                            on conflict (day, bucket, who) do update set used = spend_counts.used + 1
                            returning used""")
                    .params(today, bucket, who).query(Integer.class).single();
            if (used == 1) {
                db.sql("delete from spend_counts where day < ?").param(today.minusDays(7)).update();
            }
            return used <= limit;
        } catch (RuntimeException e) {
            log.warn("Could not count {}, refusing", bucket, e);
            return false;
        }
    }
}
