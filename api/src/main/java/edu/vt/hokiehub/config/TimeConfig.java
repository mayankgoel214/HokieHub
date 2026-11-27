package edu.vt.hokiehub.config;

import java.time.Clock;
import java.time.ZoneId;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class TimeConfig {

    /** Blacksburg's clock: "today" for a game or a lease is a Virginia date. */
    public static final ZoneId CAMPUS = ZoneId.of("America/New_York");

    @Bean
    Clock clock() {
        return Clock.system(CAMPUS);
    }
}
