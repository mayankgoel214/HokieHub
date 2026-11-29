package edu.vt.hokiehub.common;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Clock;
import java.time.Duration;
import org.junit.jupiter.api.Test;
import org.springframework.data.redis.connection.lettuce.LettuceConnectionFactory;
import org.springframework.data.redis.core.StringRedisTemplate;

/** With Redis unreachable: chat limits let students through, the limits that protect a bill do not. */
class RateLimiterTest {

    static RateLimiter withRedisDown() {
        LettuceConnectionFactory nowhere = new LettuceConnectionFactory("127.0.0.1", 1);
        nowhere.afterPropertiesSet();
        return new RateLimiter(new StringRedisTemplate(nowhere), Clock.systemUTC());
    }

    @Test
    void anOrdinaryLimitFailsOpen() {
        assertThat(withRedisDown().allow("message", "alice", 5, Duration.ofMinutes(1))).isTrue();
    }

    @Test
    void aBillLimitFailsClosed() {
        assertThat(withRedisDown().allowOrRefuse("draft", "alice", 5, Duration.ofDays(1))).isFalse();
    }
}
