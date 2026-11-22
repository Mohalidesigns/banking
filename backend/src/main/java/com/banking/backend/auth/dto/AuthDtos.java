package com.banking.backend.auth.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;

import java.util.List;
import java.util.UUID;

public final class AuthDtos {

    private AuthDtos() {}

    public record RegulatorLoginRequest(
            @NotBlank @Email String email,
            @NotBlank String password,
            boolean rememberDevice
    ) {}

    public record PortalLoginRequest(
            @NotBlank String institutionCode,
            @NotBlank @Email String email,
            @NotBlank String password
    ) {}

    public record PasswordResetRequest(
            @NotBlank @Email String email
    ) {}

    public record PortalContextDto(
            UUID institutionId,
            String institutionCode,
            String institutionName
    ) {}

    public record UserDto(
            UUID id,
            String staffId,
            String fullName,
            String email,
            String initials,
            String jobTitle,
            String role,
            List<UUID> jurisdictionIds,
            PortalContextDto portal
    ) {}

    public record JurisdictionDto(
            UUID id,
            String code,
            String name,
            String shortName,
            String currency
    ) {}

    public record SessionResponse(
            String accessToken,
            UserDto user,
            List<JurisdictionDto> jurisdictions
    ) {}

    public record PasswordResetResponse(
            boolean accepted,
            String message
    ) {}
}
