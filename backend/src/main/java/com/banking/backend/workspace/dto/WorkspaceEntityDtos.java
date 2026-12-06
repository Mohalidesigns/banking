package com.banking.backend.workspace.dto;

import com.banking.backend.workspace.WorkQueueEntity;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

/** Response DTOs mirroring the entity JSON field names (storage paths are never exposed). */
public final class WorkspaceEntityDtos {

    private WorkspaceEntityDtos() {
    }

    public record WorkQueueDto(
            UUID id,
            Instant createdAt,
            UUID createdBy,
            Instant updatedAt,
            String title,
            String itemType,
            String priority,
            String status,
            LocalDate dueDate,
            UUID institutionId,
            String institutionName,
            UUID assigneeId,
            String assigneeName,
            String referenceCode,
            String targetRoute,
            String notes
    ) {
        public static WorkQueueDto from(WorkQueueEntity e) {
            return new WorkQueueDto(
                    e.getId(),
                    e.getCreatedAt(),
                    e.getCreatedBy(),
                    e.getUpdatedAt(),
                    e.getTitle(),
                    e.getItemType(),
                    e.getPriority(),
                    e.getStatus(),
                    e.getDueDate(),
                    e.getInstitutionId(),
                    e.getInstitutionName(),
                    e.getAssigneeId(),
                    e.getAssigneeName(),
                    e.getReferenceCode(),
                    e.getTargetRoute(),
                    e.getNotes()
            );
        }
    }
}
