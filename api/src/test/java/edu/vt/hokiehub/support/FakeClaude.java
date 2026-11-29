package edu.vt.hokiehub.support;

import com.sun.net.httpserver.HttpServer;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;
import java.util.concurrent.CopyOnWriteArrayList;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.test.context.DynamicPropertyRegistrar;

/**
 * A stand-in for the Claude Messages API on a local port, so the real Anthropic SDK is exercised
 * end to end without a key or a bill (decision 17). It records every request and answers with
 * whatever the test set last.
 */
@TestConfiguration(proxyBeanMethods = false)
public class FakeClaude {

    public record Request(String path, Map<String, List<String>> headers, String body) {
        public String header(String name) {
            return headers.entrySet().stream().filter(e -> e.getKey().equalsIgnoreCase(name))
                    .findFirst().map(e -> String.join(",", e.getValue())).orElse(null);
        }
    }

    private static final HttpServer SERVER;
    private static final List<Request> REQUESTS = new CopyOnWriteArrayList<>();
    private static volatile int status = 200;
    private static volatile String body = "{}";

    static {
        try {
            SERVER = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
        SERVER.createContext("/", exchange -> {
            String received = new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8);
            REQUESTS.add(new Request(exchange.getRequestURI().getPath(), Map.copyOf(exchange.getRequestHeaders()), received));
            byte[] out = body.getBytes(StandardCharsets.UTF_8);
            exchange.getResponseHeaders().add("Content-Type", "application/json");
            exchange.getResponseHeaders().add("x-should-retry", "false"); // a failure is answered once, not retried
            exchange.sendResponseHeaders(status, out.length);
            exchange.getResponseBody().write(out);
            exchange.close();
        });
        SERVER.start();
    }

    /** Claude finishing normally with this text (for structured output, the JSON answer). */
    public static void answers(String text) {
        respond(200, message("end_turn", "[{\"type\":\"text\",\"text\":" + quote(text) + "}]"));
    }

    public static void refuses() {
        respond(200, message("refusal", "[]"));
    }

    public static void fails(int httpStatus) {
        respond(httpStatus, "{\"type\":\"error\",\"error\":{\"type\":\"api_error\",\"message\":\"Internal server error\"}}");
    }

    public static void respond(int httpStatus, String json) {
        status = httpStatus;
        body = json;
        REQUESTS.clear();
    }

    public static List<Request> requests() {
        return List.copyOf(REQUESTS);
    }

    static String message(String stopReason, String content) {
        return """
                {"id":"msg_test","type":"message","role":"assistant","model":"claude-opus-5-5","content":%s,
                 "stop_reason":"%s","stop_sequence":null,"usage":{"input_tokens":1200,"output_tokens":90}}""".formatted(content, stopReason);
    }

    static String quote(String s) {
        return "\"" + s.replace("\\", "\\\\").replace("\"", "\\\"").replace("\n", "\\n") + "\"";
    }

    @Bean
    DynamicPropertyRegistrar fakeClaudeProperties() {
        return registry -> {
            registry.add("hokiehub.drafts.base-url", () -> "http://127.0.0.1:" + SERVER.getAddress().getPort());
            registry.add("hokiehub.drafts.api-key", () -> "test-key-not-real");
        };
    }
}
