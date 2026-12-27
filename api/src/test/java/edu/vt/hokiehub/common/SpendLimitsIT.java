package edu.vt.hokiehub.common;

import static org.assertj.core.api.Assertions.assertThat;

import edu.vt.hokiehub.support.ApiIT;
import java.time.Clock;
import java.time.Duration;
import java.util.UUID;
import java.util.stream.IntStream;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.jdbc.datasource.DriverManagerDataSource;

@ApiIT
class SpendLimitsIT {

    @Autowired SpendLimits limits;
    @Autowired StringRedisTemplate redis;
    @Autowired JdbcClient db;
    @Autowired Clock clock;

    final String who = UUID.randomUUID().toString();

    @Test
    void usesAtTheSameMomentCannotSlipPast() {
        long allowed = IntStream.range(0, 40).parallel().filter(i -> limits.allowToday("test", who, 5)).count();
        assertThat(allowed).isEqualTo(5);
    }

    /** The server sleeping, or Redis restarting, must not hand out a new allowance. */
    @Test
    void aRestartForgetsNothing() {
        assertThat(limits.allowToday("test", who, 1)).isTrue();
        redis.getConnectionFactory().getConnection().serverCommands().flushAll();
        assertThat(new SpendLimits(db, clock).allowToday("test", who, 1)).isFalse();
    }

    @Test
    void tomorrowStartsAgain() {
        assertThat(limits.allowToday("test", who, 1)).isTrue();
        assertThat(new SpendLimits(db, Clock.offset(clock, Duration.ofDays(1))).allowToday("test", who, 1)).isTrue();
    }

    @Test
    void refusesWhenItCannotCount() {
        var nowhere = JdbcClient.create(new DriverManagerDataSource("jdbc:postgresql://127.0.0.1:1/none?connectTimeout=1", "x", "x"));
        assertThat(new SpendLimits(nowhere, clock).allowToday("test", who, 5)).isFalse();
    }
}
