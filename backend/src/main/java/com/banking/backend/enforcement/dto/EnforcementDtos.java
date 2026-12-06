package com.banking.backend.enforcement.dto;

import com.banking.backend.enforcement.DirectiveEntity;
import com.banking.backend.enforcement.EnforcementCaseEntity;
import com.banking.backend.enforcement.SanctionPenaltyEntity;
import com.banking.backend.enforcement.WatchlistEntryEntity;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

/** Response DTOs mirroring the entity JSON field names (storage paths are never exposed). */
public final class EnforcementDtos {

    private EnforcementDtos() {
    }

    public record DirectiveDto(
            UUID id,
            Instant createdAt,
            UUID createdBy,
            Instant updatedAt,
            String reference,
            UUID institutionId,
            String institutionName,
            String title,
            String directiveType,
            String status,
            String severity,
            String summary,
            String citations,
            String requiredActions,
            LocalDate issueDate,
            LocalDate responseDeadline,
            String issuedByName,
            Instant acknowledgedAt,
            String acknowledgedByName,
            String institutionRespPosition,
            String institutionRespText,
            Instant respondedAt
    ) {
        public static DirectiveDto from(DirectiveEntity e) {
            return new DirectiveDto(
                    e.getId(),
                    e.getCreatedAt(),
                    e.getCreatedBy(),
                    e.getUpdatedAt(),
                    e.getReference(),
                    e.getInstitutionId(),
                    e.getInstitutionName(),
                    e.getTitle(),
                    e.getDirectiveType(),
                    e.getStatus(),
                    e.getSeverity(),
                    e.getSummary(),
                    e.getCitations(),
                    e.getRequiredActions(),
                    e.getIssueDate(),
                    e.getResponseDeadline(),
                    e.getIssuedByName(),
                    e.getAcknowledgedAt(),
                    e.getAcknowledgedByName(),
                    e.getInstitutionRespPosition(),
                    e.getInstitutionRespText(),
                    e.getRespondedAt()
            );
        }
    }

    public record EnforcementCaseDto(
            UUID id,
            Instant createdAt,
            UUID createdBy,
            Instant updatedAt,
            String reference,
            UUID institutionId,
            String institutionName,
            String title,
            String severity,
            String status,
            String leadOfficerName,
            String linkedDirectiveRef,
            String linkedFindingRef,
            String summary
    ) {
        public static EnforcementCaseDto from(EnforcementCaseEntity e) {
            return new EnforcementCaseDto(
                    e.getId(),
                    e.getCreatedAt(),
                    e.getCreatedBy(),
                    e.getUpdatedAt(),
                    e.getReference(),
                    e.getInstitutionId(),
                    e.getInstitutionName(),
                    e.getTitle(),
                    e.getSeverity(),
                    e.getStatus(),
                    e.getLeadOfficerName(),
                    e.getLinkedDirectiveRef(),
                    e.getLinkedFindingRef(),
                    e.getSummary()
            );
        }
    }

    public record SanctionPenaltyDto(
            UUID id,
            Instant createdAt,
            UUID createdBy,
            Instant updatedAt,
            String reference,
            UUID institutionId,
            String institutionName,
            String category,
            String title,
            BigDecimal amountNgn,
            String status,
            String rationale,
            Instant imposedAt,
            String imposedByName,
            String appealNote,
            Instant liftedAt
    ) {
        public static SanctionPenaltyDto from(SanctionPenaltyEntity e) {
            return new SanctionPenaltyDto(
                    e.getId(),
                    e.getCreatedAt(),
                    e.getCreatedBy(),
                    e.getUpdatedAt(),
                    e.getReference(),
                    e.getInstitutionId(),
                    e.getInstitutionName(),
                    e.getCategory(),
                    e.getTitle(),
                    e.getAmountNgn(),
                    e.getStatus(),
                    e.getRationale(),
                    e.getImposedAt(),
                    e.getImposedByName(),
                    e.getAppealNote(),
                    e.getLiftedAt()
            );
        }
    }

    public record WatchlistEntryDto(
            UUID id,
            Instant createdAt,
            UUID createdBy,
            Instant updatedAt,
            UUID institutionId,
            String institutionName,
            String reason,
            String tier,
            String addedByName,
            boolean active,
            LocalDate reviewDate
    ) {
        public static WatchlistEntryDto from(WatchlistEntryEntity e) {
            return new WatchlistEntryDto(
                    e.getId(),
                    e.getCreatedAt(),
                    e.getCreatedBy(),
                    e.getUpdatedAt(),
                    e.getInstitutionId(),
                    e.getInstitutionName(),
                    e.getReason(),
                    e.getTier(),
                    e.getAddedByName(),
                    e.isActive(),
                    e.getReviewDate()
            );
        }
    }
}
