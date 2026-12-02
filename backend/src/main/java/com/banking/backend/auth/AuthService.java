package com.banking.backend.auth;

import com.banking.backend.auth.dto.AuthDtos.JurisdictionDto;
import com.banking.backend.auth.dto.AuthDtos.MfaSetupResponse;
import com.banking.backend.auth.dto.AuthDtos.MfaStatusResponse;
import com.banking.backend.auth.dto.AuthDtos.PasswordResetResponse;
import com.banking.backend.auth.dto.AuthDtos.PortalContextDto;
import com.banking.backend.auth.dto.AuthDtos.PortalLoginRequest;
import com.banking.backend.auth.dto.AuthDtos.RegulatorLoginRequest;
import com.banking.backend.auth.dto.AuthDtos.SessionResponse;
import com.banking.backend.auth.dto.AuthDtos.UserDto;
import com.banking.backend.common.exception.BadRequestException;
import com.banking.backend.common.exception.ResourceNotFoundException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;

@Service
public class AuthService {

    private static final String MFA_ISSUER = "Atheris Reg";

    private final AppUserRepository userRepository;
    private final JurisdictionRepository jurisdictionRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final TotpService totpService;

    public AuthService(
            AppUserRepository userRepository,
            JurisdictionRepository jurisdictionRepository,
            PasswordEncoder passwordEncoder,
            JwtService jwtService,
            TotpService totpService
    ) {
        this.userRepository = userRepository;
        this.jurisdictionRepository = jurisdictionRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
        this.totpService = totpService;
    }

    public SessionResponse signIn(RegulatorLoginRequest req) {
        AppUserEntity user = userRepository.findByEmailIgnoreCase(req.email().trim())
                .orElseThrow(() -> new BadRequestException("Invalid email or password"));
        if (!user.isActive() || RoleKey.fromKey(user.getRoleKey()).isInstitutionRole()) {
            throw new BadRequestException("Invalid regulator credentials");
        }
        if (!passwordEncoder.matches(req.password(), user.getPasswordHash())) {
            throw new BadRequestException("Invalid email or password");
        }
        verifyMfaIfEnrolled(user, req.totpCode());
        return buildSession(user);
    }

    public SessionResponse portalSignIn(PortalLoginRequest req) {
        AppUserEntity user = userRepository
                .findByEmailIgnoreCaseAndPortalInstitutionCodeIgnoreCase(
                        req.email().trim(),
                        req.institutionCode().trim()
                )
                .orElseThrow(() -> new BadRequestException("Invalid institution code, email, or password"));
        if (!user.isActive() || !RoleKey.fromKey(user.getRoleKey()).isInstitutionRole()) {
            throw new BadRequestException("Invalid portal credentials");
        }
        if (!passwordEncoder.matches(req.password(), user.getPasswordHash())) {
            throw new BadRequestException("Invalid institution code, email, or password");
        }
        verifyMfaIfEnrolled(user, req.totpCode());
        return buildSession(user);
    }

    public SessionResponse currentSession(UUID userId) {
        AppUserEntity user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));
        return buildSession(user);
    }

    public PasswordResetResponse requestPasswordReset(String email) {
        return new PasswordResetResponse(
                true,
                "If an account exists for " + email.trim() + ", password reset instructions have been queued."
        );
    }

    @Transactional
    public MfaSetupResponse setupMfa(UUID userId) {
        AppUserEntity user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));
        String secret = user.getMfaSecret();
        if (secret == null || secret.isBlank()) {
            secret = totpService.generateSecret();
            user.setMfaSecret(secret);
            userRepository.save(user);
        }
        String uri = totpService.buildOtpAuthUri(MFA_ISSUER, user.getEmail(), secret);
        return new MfaSetupResponse(secret, uri, MFA_ISSUER, user.getEmail());
    }

    @Transactional
    public MfaStatusResponse verifyMfaSetup(UUID userId, String code) {
        AppUserEntity user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));
        if (user.getMfaSecret() == null || user.getMfaSecret().isBlank()) {
            throw new BadRequestException("MFA setup has not been initiated");
        }
        if (!totpService.verifyCode(user.getMfaSecret(), code)) {
            throw new BadRequestException("Invalid authenticator verification code");
        }
        user.setMfaEnabled(true);
        user.setMfaVerified(true);
        userRepository.save(user);
        return new MfaStatusResponse(true, true, "Authenticator app MFA verified and enabled.");
    }

    @Transactional
    public MfaStatusResponse disableMfa(UUID userId, String code) {
        AppUserEntity user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));
        if (user.isMfaVerified() && !totpService.verifyCode(user.getMfaSecret(), code)) {
            throw new BadRequestException("Invalid authenticator verification code");
        }
        user.setMfaEnabled(false);
        user.setMfaVerified(false);
        user.setMfaSecret(null);
        userRepository.save(user);
        return new MfaStatusResponse(false, false, "Authenticator app MFA disabled.");
    }

    private void verifyMfaIfEnrolled(AppUserEntity user, String totpCode) {
        if (user.isMfaEnabled() && user.isMfaVerified()) {
            if (totpCode == null || totpCode.isBlank()) {
                throw new BadRequestException("MFA_REQUIRED: 6-digit authenticator app code is required");
            }
            if (!totpService.verifyCode(user.getMfaSecret(), totpCode)) {
                throw new BadRequestException("Invalid authenticator app code");
            }
        }
    }

    private SessionResponse buildSession(AppUserEntity user) {
        String token = jwtService.generateToken(user);
        List<JurisdictionDto> jurisdictions = RoleKey.fromKey(user.getRoleKey()).isInstitutionRole()
                ? List.of()
                : jurisdictionRepository.findAllByActiveTrueOrderByCodeAsc().stream()
                        .map(j -> new JurisdictionDto(j.getId(), j.getCode(), j.getName(), j.getShortName(), j.getCurrency()))
                        .toList();

        PortalContextDto portal = user.getPortalInstitutionId() == null ? null : new PortalContextDto(
                user.getPortalInstitutionId(),
                user.getPortalInstitutionCode(),
                user.getPortalInstitutionName()
        );

        UserDto userDto = new UserDto(
                user.getId(),
                user.getStaffId(),
                user.getFullName(),
                user.getEmail(),
                user.getInitials(),
                user.getJobTitle(),
                user.getRoleKey(),
                user.getJurisdictions().stream().map(JurisdictionEntity::getId).toList(),
                portal,
                user.isMfaEnabled(),
                user.isMfaVerified()
        );
        return new SessionResponse(token, userDto, jurisdictions);
    }
}
