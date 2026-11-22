package com.banking.backend.common.api;

import java.time.Instant;
import java.util.Map;

/**
 * Standardised API error envelope returned across all REST endpoints.
 */
public record ApiError(
        Instant timestamp,
        int status,
        String error,
        String code,
        String message,
        String path,
        Map<String, String> fieldErrors
) {
    public static ApiError of(int status, String error, String code, String message, String path) {
        return new ApiError(Instant.now(), status, error, code, message, path, Map.of());
    }

    public static ApiError validation(String message, String path, Map<String, String> fieldErrors) {
        return new ApiError(Instant.now(), 400, "Bad Request", "VALIDATION_ERROR", message, path, fieldErrors);
    }
}
