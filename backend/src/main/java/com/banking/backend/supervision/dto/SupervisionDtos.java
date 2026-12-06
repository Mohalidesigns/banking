package com.banking.backend.supervision.dto;

import com.banking.backend.supervision.RiskAssessmentEntity;
import com.banking.backend.supervision.RiskMethodologyEntity;
import com.banking.backend.supervision.SupervisoryPlanEntity;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

/** Response DTOs mirroring the entity JSON field names (storage paths are never exposed). */
public final class SupervisionDtos {

    private SupervisionDtos() {
    }

    public record RiskAssessmentDto(
            UUID id,
            Instant createdAt,
            UUID createdBy,
            Instant updatedAt,
            String reference,
            UUID institutionId,
            String institutionName,
            int assessmentYear,
            LocalDate periodStart,
            LocalDate periodEnd,
            UUID methodologyId,
            String methodologyName,
            String status,
            BigDecimal inherentScore,
            BigDecimal controlScore,
            BigDecimal compositeScore,
            String overallRisk,
            String supervisoryIntensity,
            String assessedByName,
            String reviewerName,
            LocalDate dueDate,
            String supervisoryJudgement,
            String categoryScoresJson,
            String approvalTrailJson
    ) {
        public static RiskAssessmentDto from(RiskAssessmentEntity e) {
            return new RiskAssessmentDto(
                    e.getId(),
                    e.getCreatedAt(),
                    e.getCreatedBy(),
                    e.getUpdatedAt(),
                    e.getReference(),
                    e.getInstitutionId(),
                    e.getInstitutionName(),
                    e.getAssessmentYear(),
                    e.getPeriodStart(),
                    e.getPeriodEnd(),
                    e.getMethodologyId(),
                    e.getMethodologyName(),
                    e.getStatus(),
                    e.getInherentScore(),
                    e.getControlScore(),
                    e.getCompositeScore(),
                    e.getOverallRisk(),
                    e.getSupervisoryIntensity(),
                    e.getAssessedByName(),
                    e.getReviewerName(),
                    e.getDueDate(),
                    e.getSupervisoryJudgement(),
                    e.getCategoryScoresJson(),
                    e.getApprovalTrailJson()
            );
        }
    }

    public record RiskMethodologyDto(
            UUID id,
            String code,
            String name,
            String version,
            String status,
            String scoringNote,
            Instant createdAt
    ) {
        public static RiskMethodologyDto from(RiskMethodologyEntity e) {
            return new RiskMethodologyDto(
                    e.getId(),
                    e.getCode(),
                    e.getName(),
                    e.getVersion(),
                    e.getStatus(),
                    e.getScoringNote(),
                    e.getCreatedAt()
            );
        }
    }

    public record SupervisoryPlanDto(
            UUID id,
            Instant createdAt,
            UUID createdBy,
            Instant updatedAt,
            String reference,
            String name,
            int planYear,
            String cycle,
            String quarter,
            UUID jurisdictionId,
            String leadName,
            String status,
            String coverageNote,
            String institutionIdsJson,
            String activitiesJson,
            String approvalTrailJson
    ) {
        public static SupervisoryPlanDto from(SupervisoryPlanEntity e) {
            return new SupervisoryPlanDto(
                    e.getId(),
                    e.getCreatedAt(),
                    e.getCreatedBy(),
                    e.getUpdatedAt(),
                    e.getReference(),
                    e.getName(),
                    e.getPlanYear(),
                    e.getCycle(),
                    e.getQuarter(),
                    e.getJurisdictionId(),
                    e.getLeadName(),
                    e.getStatus(),
                    e.getCoverageNote(),
                    e.getInstitutionIdsJson(),
                    e.getActivitiesJson(),
                    e.getApprovalTrailJson()
            );
        }
    }
}
