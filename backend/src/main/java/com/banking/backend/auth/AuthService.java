package com.banking.backend.auth;

import com.banking.backend.auth.dto.AuthDtos.JurisdictionDto;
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

import java.util.List;
import java.util.UUID;

@Service
public class AuthService {

    private final AppUserRepository userRepository;
    private final JurisdictionRepository jurisdictionRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;

    public AuthService(
            AppUserRepository userRepository,
            JurisdictionRepository jurisdictionRepository,
            PasswordEncoder passwordEncoder,
            JwtService jwtService
    ) {
        this.userRepository = userRepository;
        this.jurisdictionRepository = jurisdictionRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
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
                portal
        );
        return new SessionResponse(token, userDto, jurisdictions);
    }
}
