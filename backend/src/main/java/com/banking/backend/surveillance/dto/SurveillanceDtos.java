package com.banking.backend.surveillance.dto;

import com.banking.backend.surveillance.EarlyWarningAlertEntity;
import com.banking.backend.surveillance.ReturnSubmissionEntity;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

/** Response DTOs mirroring the entity JSON field names (storage paths are never exposed). */
public final class SurveillanceDtos {

    private SurveillanceDtos() {
    }

    public record EarlyWarningAlertDto(
            UUID id,
            Instant createdAt,
            UUID createdBy,
            Instant updatedAt,
            String reference,
            UUID institutionId,
            String institutionName,
            String sourceReturnRef,
            String indicatorCode,
            String severity,
            String status,
            String title,
            String triggerSummary,
            String assignedToName,
            String linkedExamRef
    ) {
        public static EarlyWarningAlertDto from(EarlyWarningAlertEntity e) {
            return new EarlyWarningAlertDto(
                    e.getId(),
                    e.getCreatedAt(),
                    e.getCreatedBy(),
                    e.getUpdatedAt(),
                    e.getReference(),
                    e.getInstitutionId(),
                    e.getInstitutionName(),
                    e.getSourceReturnRef(),
                    e.getIndicatorCode(),
                    e.getSeverity(),
                    e.getStatus(),
                    e.getTitle(),
                    e.getTriggerSummary(),
                    e.getAssignedToName(),
                    e.getLinkedExamRef()
            );
        }
    }

    public record ReturnSubmissionDto(
            UUID id,
            Instant createdAt,
            UUID createdBy,
            Instant updatedAt,
            String reference,
            String returnCode,
            String returnName,
            UUID institutionId,
            String institutionName,
            String periodLabel,
            LocalDate dueDate,
            Instant submittedAt,
            String status,
            String reviewStatus,
            int version,
            String validationStatus,
            String fileName,
            String reviewerNotes
    ) {
        public static ReturnSubmissionDto from(ReturnSubmissionEntity e) {
            return new ReturnSubmissionDto(
                    e.getId(),
                    e.getCreatedAt(),
                    e.getCreatedBy(),
                    e.getUpdatedAt(),
                    e.getReference(),
                    e.getReturnCode(),
                    e.getReturnName(),
                    e.getInstitutionId(),
                    e.getInstitutionName(),
                    e.getPeriodLabel(),
                    e.getDueDate(),
                    e.getSubmittedAt(),
                    e.getStatus(),
                    e.getReviewStatus(),
                    e.getVersion(),
                    e.getValidationStatus(),
                    e.getFileName(),
                    e.getReviewerNotes()
            );
        }
    }
}
