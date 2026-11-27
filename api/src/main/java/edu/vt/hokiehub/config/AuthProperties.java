package edu.vt.hokiehub.config;

import java.util.Set;
import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties("hokiehub.auth")
public record AuthProperties(
        String issuer,
        String jwkSetUri,
        String audience,
        String emailDomain,
        Set<String> inboxProvingMethods) {}
