package edu.vt.hokiehub.support;

import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.context.annotation.Bean;
import org.springframework.test.context.DynamicPropertyRegistrar;
import org.testcontainers.containers.GenericContainer;
import org.testcontainers.postgresql.PostgreSQLContainer;
import org.testcontainers.utility.DockerImageName;

/** The same Postgres (with pgvector) and Redis that production runs, and S3Mock, started once per test JVM. */
@TestConfiguration(proxyBeanMethods = false)
public class Containers {

    @Bean
    @ServiceConnection
    PostgreSQLContainer postgres() {
        return new PostgreSQLContainer(DockerImageName.parse("pgvector/pgvector:pg17").asCompatibleSubstituteFor("postgres"));
    }

    /** S3-compatible storage for listing photos. Supabase Storage speaks the same protocol live. */
    @Bean
    GenericContainer<?> s3() {
        return new GenericContainer<>(DockerImageName.parse("adobe/s3mock:5.2.3"))
                .withEnv("COM_ADOBE_TESTING_S3MOCK_STORE_INITIAL_BUCKETS", "listing-photos")
                .withExposedPorts(9090);
    }

    @Bean
    DynamicPropertyRegistrar s3Properties(GenericContainer<?> s3) {
        return registry -> {
            String base = "http://" + s3.getHost() + ":" + s3.getMappedPort(9090);
            registry.add("hokiehub.photos.endpoint", () -> base);
            registry.add("hokiehub.photos.public-base-url", () -> base + "/listing-photos");
        };
    }

    @Bean
    @ServiceConnection(name = "redis")
    GenericContainer<?> redis() {
        return new GenericContainer<>(DockerImageName.parse("redis:7-alpine")).withExposedPorts(6379);
    }
}
