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
 * A stand-in for the Gemini API on a local port, so Google's real Gen AI SDK is exercised end to
 * end without a key or a bill (decision 18). It records every request and answers with whatever
 * the test set last.
 */
@TestConfiguration(proxyBeanMethods = false)
public class FakeGemini {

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
            exchange.sendResponseHeaders(status, out.length);
            exchange.getResponseBody().write(out);
            exchange.close();
        });
        SERVER.start();
    }

    /** Gemini finishing normally with this text (for structured output, the JSON answer). */
    public static void answers(String text) {
        respond(200, """
                {"candidates":[{"content":{"role":"model","parts":[{"text":%s}]},"finishReason":"STOP"}],
                 "usageMetadata":{"promptTokenCount":1200,"candidatesTokenCount":90}}""".formatted(quote(text)));
    }

    /** The photo stopped by Gemini's safety filters: no candidate text, a block reason instead. */
    public static void blocks() {
        respond(200, """
                {"promptFeedback":{"blockReason":"SAFETY"},"usageMetadata":{"promptTokenCount":1200}}""");
    }

    /** Stopped part way for safety, with a candidate but no usable text. */
    public static void stopsForSafety() {
        respond(200, """
                {"candidates":[{"content":{"role":"model","parts":[]},"finishReason":"SAFETY"}]}""");
    }

    public static void fails(int httpStatus) {
        respond(httpStatus, "{\"error\":{\"code\":%d,\"message\":\"Internal error\",\"status\":\"INTERNAL\"}}".formatted(httpStatus));
    }

    public static void respond(int httpStatus, String json) {
        status = httpStatus;
        body = json;
        REQUESTS.clear();
    }

    public static List<Request> requests() {
        return List.copyOf(REQUESTS);
    }

    static String quote(String s) {
        return "\"" + s.replace("\\", "\\\\").replace("\"", "\\\"").replace("\n", "\\n") + "\"";
    }

    @Bean
    DynamicPropertyRegistrar fakeGeminiProperties() {
        return registry -> {
            registry.add("hokiehub.drafts.base-url", () -> "http://127.0.0.1:" + SERVER.getAddress().getPort());
            registry.add("hokiehub.drafts.api-key", () -> "test-key-not-real");
        };
    }
}
