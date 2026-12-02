package com.banking.backend.workspace.dto;

import java.time.Instant;
import java.util.UUID;

public final class WorkspaceDtos {

    private WorkspaceDtos() {}

    public record NotificationDto(
            UUID id,
            String category,
            String severity,
            String title,
            String body,
            String recordRef,
            String targetRoute,
            boolean read,
            Instant createdAt
    ) {}
}
