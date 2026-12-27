package edu.vt.hokiehub.common;

import java.time.Clock;
import java.time.Duration;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Component;

/**
 * Fixed-window counters in Redis, shared by every API instance: INCR a key per member per window
 * and expire it after two windows. Fails open if Redis is down: a missed limit is better than
 * students unable to reply. Limits that protect a bill are in {@link SpendLimits}.
 */
@Component
public class RateLimiter {

    private static final Logger log = LoggerFactory.getLogger(RateLimiter.class);

    private final StringRedisTemplate redis;
    private final Clock clock;

    public RateLimiter(StringRedisTemplate redis, Clock clock) {
        this.redis = redis;
        this.clock = clock;
    }

    /** True when this call is within the limit; counts it either way. Allows when Redis is down. */
    public boolean allow(String bucket, String who, int limit, Duration window) {
        long slot = clock.millis() / window.toMillis();
        String key = "rl:" + bucket + ":" + who + ":" + slot;
        try {
            Long count = redis.opsForValue().increment(key);
            if (count != null && count == 1) {
                redis.expire(key, window.multipliedBy(2));
            }
            return count == null || count <= limit;
        } catch (RuntimeException e) {
            log.warn("Rate limiter unavailable, allowing {} for {}", bucket, who, e);
            return true;
        }
    }
}
