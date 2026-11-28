package edu.vt.hokiehub;

import static org.assertj.core.api.Assertions.assertThat;

import edu.vt.hokiehub.support.ApiIT;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.stream.Stream;
import javax.sql.DataSource;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;

/**
 * The demo listings once lived in a numbered migration (V1000). Flyway then refused the next real
 * migration (V3) on every database that had the demo loaded, because 3 is "older" than 1000, and
 * the API would not start. Tests did not catch it because test databases never load the demo.
 */
@ApiIT
class DemoDataIT {

    @Autowired DataSource dataSource;

    @Test
    void demoDataIsRepeatableNeverNumbered() throws Exception {
        try (Stream<Path> files = Files.list(Path.of("src/main/resources/db/demo"))) {
            assertThat(files.map(p -> p.getFileName().toString())).allMatch(name -> name.startsWith("R__"));
        }
    }

    @Test
    void schemaPlusDemoMigratesAndRunsTwiceHarmlessly() {
        Flyway flyway = Flyway.configure()
                .dataSource(dataSource)
                .schemas("demo_check")
                .locations("classpath:db/migration", "classpath:db/demo")
                .load();
        flyway.migrate();
        flyway.migrate(); // a second run (as on every restart with new migrations) must not fail
        JdbcTemplate jdbc = new JdbcTemplate(dataSource);
        assertThat(jdbc.queryForObject("select count(*) from demo_check.listings", Integer.class)).isEqualTo(8);
        assertThat(flyway.validateWithResult().validationSuccessful).isTrue();
    }
}
