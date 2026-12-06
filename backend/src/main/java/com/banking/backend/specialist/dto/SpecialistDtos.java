package com.banking.backend.specialist.dto;

import com.banking.backend.specialist.SpecialistAssessmentEntity;
import java.time.Instant;
import java.util.UUID;

/** Response DTOs mirroring the entity JSON field names (storage paths are never exposed). */
public final class SpecialistDtos {

    private SpecialistDtos() {
    }

    public record SpecialistAssessmentDto(
            UUID id,
            Instant createdAt,
            UUID createdBy,
            Instant updatedAt,
            String reference,
            String domain,
            UUID institutionId,
            String institutionName,
            String title,
            String status,
            String leadSpecialistName,
            String riskRating,
            String checklistSummary,
            String reportDraft
    ) {
        public static SpecialistAssessmentDto from(SpecialistAssessmentEntity e) {
            return new SpecialistAssessmentDto(
                    e.getId(),
                    e.getCreatedAt(),
                    e.getCreatedBy(),
                    e.getUpdatedAt(),
                    e.getReference(),
                    e.getDomain(),
                    e.getInstitutionId(),
                    e.getInstitutionName(),
                    e.getTitle(),
                    e.getStatus(),
                    e.getLeadSpecialistName(),
                    e.getRiskRating(),
                    e.getChecklistSummary(),
                    e.getReportDraft()
            );
        }
    }
}
