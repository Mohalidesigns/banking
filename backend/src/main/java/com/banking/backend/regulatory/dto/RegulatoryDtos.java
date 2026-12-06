package com.banking.backend.regulatory.dto;

import com.banking.backend.regulatory.CorrespondenceEntity;
import com.banking.backend.regulatory.RegulatoryFrameworkEntity;
import com.banking.backend.regulatory.RegulatoryObligationEntity;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

/** Response DTOs mirroring the entity JSON field names (storage paths are never exposed). */
public final class RegulatoryDtos {

    private RegulatoryDtos() {
    }

    public record CorrespondenceDto(
            UUID id,
            Instant createdAt,
            UUID createdBy,
            Instant updatedAt,
            String reference,
            UUID institutionId,
            String institutionName,
            String direction,
            String kind,
            String subject,
            String body,
            String status,
            String relatedRef,
            LocalDate dueDate,
            String issuedByName,
            Instant acknowledgedAt,
            String responseText,
            Instant respondedAt
    ) {
        public static CorrespondenceDto from(CorrespondenceEntity e) {
            return new CorrespondenceDto(
                    e.getId(),
                    e.getCreatedAt(),
                    e.getCreatedBy(),
                    e.getUpdatedAt(),
                    e.getReference(),
                    e.getInstitutionId(),
                    e.getInstitutionName(),
                    e.getDirection(),
                    e.getKind(),
                    e.getSubject(),
                    e.getBody(),
                    e.getStatus(),
                    e.getRelatedRef(),
                    e.getDueDate(),
                    e.getIssuedByName(),
                    e.getAcknowledgedAt(),
                    e.getResponseText(),
                    e.getRespondedAt()
            );
        }
    }

    public record RegulatoryFrameworkDto(
            UUID id,
            Instant createdAt,
            UUID createdBy,
            Instant updatedAt,
            String code,
            String title,
            String category,
            String authority,
            LocalDate effectiveDate,
            String status,
            String summary
    ) {
        public static RegulatoryFrameworkDto from(RegulatoryFrameworkEntity e) {
            return new RegulatoryFrameworkDto(
                    e.getId(),
                    e.getCreatedAt(),
                    e.getCreatedBy(),
                    e.getUpdatedAt(),
                    e.getCode(),
                    e.getTitle(),
                    e.getCategory(),
                    e.getAuthority(),
                    e.getEffectiveDate(),
                    e.getStatus(),
                    e.getSummary()
            );
        }
    }

    public record RegulatoryObligationDto(
            UUID id,
            Instant createdAt,
            UUID createdBy,
            Instant updatedAt,
            String reference,
            UUID frameworkId,
            String frameworkCode,
            String title,
            String frequency,
            String applicableCategories,
            String complianceStatus,
            String ownerTeam,
            LocalDate nextDueDate
    ) {
        public static RegulatoryObligationDto from(RegulatoryObligationEntity e) {
            return new RegulatoryObligationDto(
                    e.getId(),
                    e.getCreatedAt(),
                    e.getCreatedBy(),
                    e.getUpdatedAt(),
                    e.getReference(),
                    e.getFrameworkId(),
                    e.getFrameworkCode(),
                    e.getTitle(),
                    e.getFrequency(),
                    e.getApplicableCategories(),
                    e.getComplianceStatus(),
                    e.getOwnerTeam(),
                    e.getNextDueDate()
            );
        }
    }
}
