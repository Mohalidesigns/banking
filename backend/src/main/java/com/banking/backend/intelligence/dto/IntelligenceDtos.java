package com.banking.backend.intelligence.dto;

import com.banking.backend.intelligence.ExaminationProgrammeEntity;
import com.banking.backend.intelligence.SupervisoryReportEntity;
import java.time.Instant;
import java.util.UUID;

/** Response DTOs mirroring the entity JSON field names (storage paths are never exposed). */
public final class IntelligenceDtos {

    private IntelligenceDtos() {
    }

    public record ExaminationProgrammeDto(
            UUID id,
            String code,
            String title,
            String examType,
            String domain,
            String version,
            String status,
            int procedureCount,
            String description,
            Instant updatedAt
    ) {
        public static ExaminationProgrammeDto from(ExaminationProgrammeEntity e) {
            return new ExaminationProgrammeDto(
                    e.getId(),
                    e.getCode(),
                    e.getTitle(),
                    e.getExamType(),
                    e.getDomain(),
                    e.getVersion(),
                    e.getStatus(),
                    e.getProcedureCount(),
                    e.getDescription(),
                    e.getUpdatedAt()
            );
        }
    }

    public record SupervisoryReportDto(
            UUID id,
            Instant createdAt,
            UUID createdBy,
            Instant updatedAt,
            String reference,
            String title,
            String reportType,
            String periodLabel,
            String status,
            String authorName,
            Instant publishedAt,
            String summary
    ) {
        public static SupervisoryReportDto from(SupervisoryReportEntity e) {
            return new SupervisoryReportDto(
                    e.getId(),
                    e.getCreatedAt(),
                    e.getCreatedBy(),
                    e.getUpdatedAt(),
                    e.getReference(),
                    e.getTitle(),
                    e.getReportType(),
                    e.getPeriodLabel(),
                    e.getStatus(),
                    e.getAuthorName(),
                    e.getPublishedAt(),
                    e.getSummary()
            );
        }
    }
}
