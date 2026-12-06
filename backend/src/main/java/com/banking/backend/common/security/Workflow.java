package com.banking.backend.common.security;

import com.banking.backend.auth.AuthenticatedActor;
import com.banking.backend.common.exception.BadRequestException;
import com.banking.backend.common.exception.ConflictException;
import com.banking.backend.common.exception.ForbiddenActionException;

import java.util.Arrays;
import java.util.Objects;
import java.util.UUID;

/** Workflow guards: allowed-status checks (409), enum-like inputs (400) and maker-checker (403). */
public final class Workflow {

    private Workflow() {
    }

    /** 409 unless {@code current} is one of {@code allowed}. */
    public static void requireStatus(String entity, String reference, String current, String... allowed) {
        boolean ok = Arrays.stream(allowed).anyMatch(a -> a.equalsIgnoreCase(current));
        if (!ok) {
            throw new ConflictException(entity + " " + reference + " is '" + current
                    + "'; this action requires status " + String.join(" or ", allowed));
        }
    }

    /** 400 unless {@code value} matches one of {@code allowed}; returns the canonical spelling. */
    public static String requireOneOf(String field, String value, String... allowed) {
        String trimmed = value == null ? "" : value.trim();
        return Arrays.stream(allowed)
                .filter(a -> a.equalsIgnoreCase(trimmed))
                .findFirst()
                .orElseThrow(() -> new BadRequestException(
                        "Invalid " + field + " '" + trimmed + "'; expected one of " + String.join(", ", allowed)));
    }

    /** Maker-checker: the approver must not be the person who created the record. Seeded rows (null) pass. */
    public static void requireDifferentActor(AuthenticatedActor actor, UUID createdBy, String action) {
        if (createdBy != null && Objects.equals(actor.userId(), createdBy)) {
            throw new ForbiddenActionException(action, actor.role().getKey(),
                    "Maker-checker: you cannot " + action + " a record you created");
        }
    }
}
