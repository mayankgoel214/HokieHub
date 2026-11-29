package edu.vt.hokiehub.common;

import java.util.LinkedHashMap;
import java.util.Map;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.context.request.WebRequest;
import org.springframework.web.servlet.mvc.method.annotation.ResponseEntityExceptionHandler;

/**
 * Field limits fail with the same shape and status as rule failures (422 with an errors map), so
 * the web client handles one format. Extending ResponseEntityExceptionHandler replaces Spring
 * Boot's default problem handler, which would otherwise answer 400 first.
 */
@RestControllerAdvice
public class ValidationAdvice extends ResponseEntityExceptionHandler {

    /**
     * A value outside a fixed list (an unknown report reason, a misspelt kind) is a field mistake
     * and gets the 422 shape. JSON that does not parse at all stays a plain 400.
     */
    @Override
    protected ResponseEntity<Object> handleHttpMessageNotReadable(
            HttpMessageNotReadableException e, HttpHeaders headers, HttpStatusCode status, WebRequest request) {
        if (!(e.getMostSpecificCause() instanceof tools.jackson.databind.exc.MismatchedInputException)) {
            return super.handleHttpMessageNotReadable(e, headers, status, request);
        }
        ProblemDetail body = ProblemDetail.forStatusAndDetail(HttpStatus.UNPROCESSABLE_CONTENT, "Some details need fixing.");
        body.setProperty("errors", Map.of());
        return ResponseEntity.unprocessableContent().body(body);
    }

    @Override
    protected ResponseEntity<Object> handleMethodArgumentNotValid(
            MethodArgumentNotValidException e, HttpHeaders headers, HttpStatusCode status, WebRequest request) {
        Map<String, String> errors = new LinkedHashMap<>();
        e.getBindingResult().getFieldErrors().forEach(f -> errors.putIfAbsent(f.getField(), f.getDefaultMessage()));
        ProblemDetail body = ProblemDetail.forStatusAndDetail(HttpStatus.UNPROCESSABLE_CONTENT, "Some details need fixing.");
        body.setProperty("errors", errors);
        return ResponseEntity.unprocessableContent().body(body);
    }
}
