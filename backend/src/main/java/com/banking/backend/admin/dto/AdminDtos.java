package com.banking.backend.admin.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;

import java.time.Instant;
import java.util.UUID;

public final class AdminDtos {

    private AdminDtos() {}

    public record AdminUserDto(
            UUID id,
            String staffId,
            String fullName,
            String email,
            String initials,
            String jobTitle,
            String roleKey,
            String roleLabel,
            boolean active,
            boolean mfaEnabled,
            String portalInstitutionCode
    ) {}

    public record CreateUserRequest(
            @NotBlank String fullName,
            @NotBlank @Email String email,
            @NotBlank String jobTitle,
            @NotBlank String roleKey,
            String initialPassword
    ) {}

    public record RoleSummaryDto(
            String key,
            String label,
            boolean institutionRole,
            long assignedUsers
    ) {}

    public record TeamDto(
            UUID id,
            String name,
            String department,
            UUID leadUserId,
            String leadName
    ) {}

    public record CreateTeamRequest(
            @NotBlank String name,
            @NotBlank String department,
            UUID leadUserId,
            @NotBlank String leadName
    ) {}

    public record AuditEventDto(
            UUID id,
            String correlationId,
            String actorId,
            String actorName,
            String actorRole,
            String action,
            String targetType,
            String targetId,
            String outcome,
            String detail,
            Instant occurredAt
    ) {}
}
