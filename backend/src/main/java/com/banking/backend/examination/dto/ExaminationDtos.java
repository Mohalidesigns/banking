package com.banking.backend.examination.dto;

import com.banking.backend.examination.CorrectiveActionEntity;
import com.banking.backend.examination.EvidenceItemEntity;
import com.banking.backend.examination.ExaminationEntity;
import com.banking.backend.examination.SupervisoryFindingEntity;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

/** Response DTOs mirroring the entity JSON field names (storage paths are never exposed). */
public final class ExaminationDtos {

    private ExaminationDtos() {
    }

    public record CorrectiveActionDto(
            UUID id,
            Instant createdAt,
            UUID createdBy,
            Instant updatedAt,
            String reference,
            UUID findingId,
            String findingRef,
            UUID institutionId,
            String institutionName,
            String title,
            String status,
            int progressPct,
            LocalDate dueDate,
            String ownerName,
            String evidenceNotes,
            String closedByName,
            Instant closedAt
    ) {
        public static CorrectiveActionDto from(CorrectiveActionEntity e) {
            return new CorrectiveActionDto(
                    e.getId(),
                    e.getCreatedAt(),
                    e.getCreatedBy(),
                    e.getUpdatedAt(),
                    e.getReference(),
                    e.getFindingId(),
                    e.getFindingRef(),
                    e.getInstitutionId(),
                    e.getInstitutionName(),
                    e.getTitle(),
                    e.getStatus(),
                    e.getProgressPct(),
                    e.getDueDate(),
                    e.getOwnerName(),
                    e.getEvidenceNotes(),
                    e.getClosedByName(),
                    e.getClosedAt()
            );
        }
    }

    public record EvidenceItemDto(
            UUID id,
            String reference,
            UUID institutionId,
            UUID examinationId,
            UUID findingId,
            UUID capId,
            String title,
            String category,
            String confidentiality,
            String reviewStatus,
            String uploadedBy,
            Instant uploadedAt
    ) {
        public static EvidenceItemDto from(EvidenceItemEntity e) {
            return new EvidenceItemDto(
                    e.getId(),
                    e.getReference(),
                    e.getInstitutionId(),
                    e.getExaminationId(),
                    e.getFindingId(),
                    e.getCapId(),
                    e.getTitle(),
                    e.getCategory(),
                    e.getConfidentiality(),
                    e.getReviewStatus(),
                    e.getUploadedBy(),
                    e.getUploadedAt()
            );
        }
    }

    public record ExaminationDto(
            UUID id,
            Instant createdAt,
            UUID createdBy,
            Instant updatedAt,
            String reference,
            String title,
            UUID institutionId,
            String institutionName,
            String examType,
            String stage,
            String status,
            String leadExaminerName,
            LocalDate plannedStart,
            LocalDate plannedEnd,
            String scopeSummary
    ) {
        public static ExaminationDto from(ExaminationEntity e) {
            return new ExaminationDto(
                    e.getId(),
                    e.getCreatedAt(),
                    e.getCreatedBy(),
                    e.getUpdatedAt(),
                    e.getReference(),
                    e.getTitle(),
                    e.getInstitutionId(),
                    e.getInstitutionName(),
                    e.getExamType(),
                    e.getStage(),
                    e.getStatus(),
                    e.getLeadExaminerName(),
                    e.getPlannedStart(),
                    e.getPlannedEnd(),
                    e.getScopeSummary()
            );
        }
    }

    public record SupervisoryFindingDto(
            UUID id,
            Instant createdAt,
            UUID createdBy,
            Instant updatedAt,
            String reference,
            UUID examinationId,
            String examinationRef,
            UUID institutionId,
            String institutionName,
            String title,
            String institutionFacingSummary,
            String fiveCsJson,
            String severity,
            String domain,
            String status,
            String raisedByName,
            LocalDate dueDate
    ) {
        public static SupervisoryFindingDto from(SupervisoryFindingEntity e) {
            return new SupervisoryFindingDto(
                    e.getId(),
                    e.getCreatedAt(),
                    e.getCreatedBy(),
                    e.getUpdatedAt(),
                    e.getReference(),
                    e.getExaminationId(),
                    e.getExaminationRef(),
                    e.getInstitutionId(),
                    e.getInstitutionName(),
                    e.getTitle(),
                    e.getInstitutionFacingSummary(),
                    e.getFiveCsJson(),
                    e.getSeverity(),
                    e.getDomain(),
                    e.getStatus(),
                    e.getRaisedByName(),
                    e.getDueDate()
            );
        }
    }
}
