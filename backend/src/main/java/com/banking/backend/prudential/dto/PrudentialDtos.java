package com.banking.backend.prudential.dto;

import com.banking.backend.prudential.PrudentialIndicatorEntity;
import com.banking.backend.prudential.StressTestRunEntity;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

/** Response DTOs mirroring the entity JSON field names (storage paths are never exposed). */
public final class PrudentialDtos {

    private PrudentialDtos() {
    }

    public record PrudentialIndicatorDto(
            UUID id,
            String code,
            String name,
            String unit,
            String frequency,
            String formula,
            BigDecimal amberThreshold,
            BigDecimal redThreshold,
            String ruleVersion,
            Instant updatedAt
    ) {
        public static PrudentialIndicatorDto from(PrudentialIndicatorEntity e) {
            return new PrudentialIndicatorDto(
                    e.getId(),
                    e.getCode(),
                    e.getName(),
                    e.getUnit(),
                    e.getFrequency(),
                    e.getFormula(),
                    e.getAmberThreshold(),
                    e.getRedThreshold(),
                    e.getRuleVersion(),
                    e.getUpdatedAt()
            );
        }
    }

    public record StressTestRunDto(
            UUID id,
            Instant createdAt,
            UUID createdBy,
            Instant updatedAt,
            String reference,
            String scenarioName,
            UUID institutionId,
            String institutionName,
            String status,
            BigDecimal baselineCar,
            BigDecimal stressedCar,
            BigDecimal baselineLcr,
            BigDecimal stressedLcr,
            String runByName,
            String reviewedByName
    ) {
        public static StressTestRunDto from(StressTestRunEntity e) {
            return new StressTestRunDto(
                    e.getId(),
                    e.getCreatedAt(),
                    e.getCreatedBy(),
                    e.getUpdatedAt(),
                    e.getReference(),
                    e.getScenarioName(),
                    e.getInstitutionId(),
                    e.getInstitutionName(),
                    e.getStatus(),
                    e.getBaselineCar(),
                    e.getStressedCar(),
                    e.getBaselineLcr(),
                    e.getStressedLcr(),
                    e.getRunByName(),
                    e.getReviewedByName()
            );
        }
    }
}
