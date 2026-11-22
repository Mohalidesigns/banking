package com.banking.backend.institution.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

import java.time.Instant;
import java.util.UUID;

public final class InstitutionDtos {

    private InstitutionDtos() {}

    public record ContactPersonDto(String name, String email, String phone) {}
    public record DatesDto(String incorporation, String licenceIssue, String commencement) {}
    public record SupervisoryDto(
            String department,
            String portfolio,
            UUID leadSupervisorId,
            String leadSupervisorName,
            UUID teamId,
            String teamName
    ) {}
    public record LogoDto(String bg, String fg, String accent, String monogram) {}

    public record InstitutionDto(
            UUID id,
            String code,
            String legalName,
            String tradingName,
            String registrationNumber,
            String licenceNumber,
            String licenceType,
            String licenceStatus,
            String category,
            String legalForm,
            String ownershipType,
            UUID jurisdictionId,
            String currency,
            String region,
            String country,
            DatesDto dates,
            String registeredAddress,
            String website,
            ContactPersonDto officialContact,
            ContactPersonDto regulatoryLiaison,
            SupervisoryDto supervisory,
            String riskRating,
            int supervisoryRating,
            String portfolioStatus,
            String status,
            String lastExaminationDate,
            int openFindingsCount,
            int branchCount,
            String totalAssetsMM,
            boolean onWatchlist,
            String notes,
            LogoDto logo,
            Instant createdAt,
            Instant updatedAt
    ) {}

    public record CreateInstitutionRequest(
            @NotBlank String code,
            @NotBlank String legalName,
            @NotBlank String tradingName,
            @NotBlank String registrationNumber,
            @NotBlank String licenceNumber,
            @NotBlank String licenceType,
            @NotBlank String category,
            @NotBlank String legalForm,
            @NotBlank String ownershipType,
            @NotNull UUID jurisdictionId,
            @NotBlank String currency,
            @NotBlank String region,
            @NotBlank String country,
            @NotBlank String incorporationDate,
            @NotBlank String licenceIssueDate,
            @NotBlank String commencementDate,
            @NotBlank String registeredAddress,
            @NotBlank String website,
            @NotBlank String officialContactName,
            @NotBlank String officialContactEmail,
            @NotBlank String officialContactPhone,
            @NotBlank String totalAssetsMM
    ) {}

    public record AssignTeamRequest(
            @NotNull UUID teamId,
            @NotBlank String teamName,
            UUID leadSupervisorId,
            @NotBlank String leadSupervisorName
    ) {}
}
