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
            boolean rememberDevice,
            String totpCode
    ) {}

    public record PortalLoginRequest(
            @NotBlank String institutionCode,
            @NotBlank @Email String email,
            @NotBlank String password,
            String totpCode
    ) {}

    public record PasswordResetRequest(
            @NotBlank @Email String email
    ) {}

    public record MfaCodeRequest(
            @NotBlank String code
    ) {}

    public record MfaSetupResponse(
            String secret,
            String otpauthUri,
            String issuer,
            String accountName
    ) {}

    public record MfaStatusResponse(
            boolean mfaEnabled,
            boolean mfaVerified,
            String message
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
            PortalContextDto portal,
            boolean mfaEnabled,
            boolean mfaVerified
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
            List<JurisdictionDto> jurisdictions,
            String refreshToken,
            long expiresIn,
            boolean mfaEnrollmentRequired,
            boolean passwordChangeRequired
    ) {}

    public record RefreshRequest(@NotBlank String refreshToken) {}

    public record LogoutRequest(String refreshToken, boolean allSessions) {}

    public record MfaSetupRequest(String code) {}

    public record ChangePasswordRequest(@NotBlank String currentPassword, @NotBlank String newPassword) {}

    public record PasswordResetConfirmRequest(@NotBlank String token, @NotBlank String newPassword) {}

    public record PasswordResetResponse(
            boolean accepted,
            String message
    ) {}
}
