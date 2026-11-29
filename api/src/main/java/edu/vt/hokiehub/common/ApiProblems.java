package edu.vt.hokiehub.common;

import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.web.ErrorResponseException;

/** Every error leaves as RFC 9457 problem+json. Rule failures carry an errors map keyed by field. */
public final class ApiProblems {

    private ApiProblems() {}

    public static ErrorResponseException notFound(String what) {
        return problem(HttpStatus.NOT_FOUND, what + " was not found.", null);
    }

    public static ErrorResponseException notYours() {
        return problem(HttpStatus.FORBIDDEN, "Only the person who posted this can change it.", null);
    }

    public static ErrorResponseException brokenRules(Map<String, String> errors) {
        return problem(HttpStatus.UNPROCESSABLE_CONTENT, "Some details need fixing.", errors);
    }

    public static ErrorResponseException forbidden(String detail) {
        return problem(HttpStatus.FORBIDDEN, detail, null);
    }

    public static ErrorResponseException tooFast(String detail) {
        return problem(HttpStatus.TOO_MANY_REQUESTS, detail, null);
    }

    public static ErrorResponseException busy(String detail) {
        return problem(HttpStatus.SERVICE_UNAVAILABLE, detail, null);
    }

    /** A 503 the app should not retry today: it carries retry=false, so the button goes away. */
    public static ErrorResponseException offForToday(String detail) {
        ErrorResponseException e = problem(HttpStatus.SERVICE_UNAVAILABLE, detail, null);
        e.getBody().setProperty("retry", false);
        return e;
    }

    public static ErrorResponseException tooLarge(String detail) {
        return problem(HttpStatus.valueOf(413), detail, null);
    }

    public static ErrorResponseException conflict(String detail) {
        return problem(HttpStatus.CONFLICT, detail, null);
    }

    private static ErrorResponseException problem(HttpStatus status, String detail, Map<String, String> errors) {
        ProblemDetail body = ProblemDetail.forStatusAndDetail(status, detail);
        if (errors != null) {
            body.setProperty("errors", errors);
        }
        return new ErrorResponseException(status, body, null);
    }
}
