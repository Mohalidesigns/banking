package com.banking.backend.auth;

import com.banking.backend.admin.AuditService;
import com.banking.backend.auth.dto.AuthDtos.ChangePasswordRequest;
import com.banking.backend.auth.dto.AuthDtos.JurisdictionDto;
import com.banking.backend.auth.dto.AuthDtos.LogoutRequest;
import com.banking.backend.auth.dto.AuthDtos.MfaSetupResponse;
import com.banking.backend.auth.dto.AuthDtos.MfaStatusResponse;
import com.banking.backend.auth.dto.AuthDtos.PasswordResetConfirmRequest;
import com.banking.backend.auth.dto.AuthDtos.PasswordResetResponse;
import com.banking.backend.auth.dto.AuthDtos.PortalContextDto;
import com.banking.backend.auth.dto.AuthDtos.PortalLoginRequest;
import com.banking.backend.auth.dto.AuthDtos.RegulatorLoginRequest;
import com.banking.backend.auth.dto.AuthDtos.SessionResponse;
import com.banking.backend.auth.dto.AuthDtos.UserDto;
import com.banking.backend.common.exception.BadRequestException;
import com.banking.backend.common.exception.ResourceNotFoundException;
import com.banking.backend.common.exception.UnauthenticatedException;
import com.banking.backend.common.mail.EmailNotificationService;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;
import java.util.HexFormat;
import java.util.List;
import java.util.Optional;
import java.util.OptionalLong;
import java.util.UUID;

/**
 * Sign-in, token lifecycle and credential management.
 * <ul>
 *   <li>One generic login error; a dummy bcrypt compare runs when the account does not exist.</li>
 *   <li>Per-account lockout after {@code app.security.lockout.max-attempts} failures, plus a per-IP
 *       failure throttle ({@link LoginThrottle}) on login, portal login, TOTP and reset requests.</li>
 *   <li>15-minute access tokens with rotating refresh tokens (reuse revokes the whole family).</li>
 *   <li>TOTP replay protection via {@code last_totp_step}; re-enrolment needs the current code.</li>
 *   <li>Restricted tokens for accounts that must change a temporary password or (when enforced)
 *       enrol MFA before using the platform.</li>
 * </ul>
 * Not {@code @Transactional} on the login path on purpose: failure counters and audit rows must
 * commit even though the request ends in an exception.
 */
@Service
public class AuthService {

    private static final String MFA_ISSUER = "Atheris Reg";
    private static final String GENERIC_LOGIN_ERROR = "Invalid credentials";
    private static final SecureRandom RANDOM = new SecureRandom();

    private final AppUserRepository userRepository;
    private final JurisdictionRepository jurisdictionRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final TotpService totpService;
    private final RefreshTokenRepository refreshTokenRepository;
    private final PasswordResetTokenRepository resetTokenRepository;
    private final LoginThrottle throttle;
    private final AuditService auditService;
    private final EmailNotificationService emailNotificationService;
    private final JdbcTemplate jdbc;
    private final boolean mfaEnforcementEnabled;
    private final int lockoutMaxAttempts;
    private final Duration lockoutDuration;
    private final Duration refreshTtl;
    private final String dummyHash;

    public AuthService(
            AppUserRepository userRepository,
            JurisdictionRepository jurisdictionRepository,
            PasswordEncoder passwordEncoder,
            JwtService jwtService,
            TotpService totpService,
            RefreshTokenRepository refreshTokenRepository,
            PasswordResetTokenRepository resetTokenRepository,
            LoginThrottle throttle,
            AuditService auditService,
            EmailNotificationService emailNotificationService,
            JdbcTemplate jdbc,
            @Value("${app.security.mfa-enforcement.enabled:true}") boolean mfaEnforcementEnabled,
            @Value("${app.security.lockout.max-attempts:5}") int lockoutMaxAttempts,
            @Value("${app.security.lockout.minutes:15}") long lockoutMinutes,
            @Value("${app.jwt.refresh-expiration-days:14}") long refreshDays
    ) {
        this.userRepository = userRepository;
        this.jurisdictionRepository = jurisdictionRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
        this.totpService = totpService;
        this.refreshTokenRepository = refreshTokenRepository;
        this.resetTokenRepository = resetTokenRepository;
        this.throttle = throttle;
        this.auditService = auditService;
        this.emailNotificationService = emailNotificationService;
        this.jdbc = jdbc;
        this.mfaEnforcementEnabled = mfaEnforcementEnabled;
        this.lockoutMaxAttempts = lockoutMaxAttempts;
        this.lockoutDuration = Duration.ofMinutes(lockoutMinutes);
        this.refreshTtl = Duration.ofDays(refreshDays);
        this.dummyHash = passwordEncoder.encode(UUID.randomUUID().toString());
    }

    // ---------------------------------------------------------------- sign-in

    public SessionResponse signIn(RegulatorLoginRequest req, String clientIp) {
        Optional<AppUserEntity> found = userRepository.findByEmailIgnoreCase(req.email().trim());
        AppUserEntity user = authenticate(found, req.password(), clientIp, "LOGIN", false);
        verifyMfaIfEnrolled(user, req.totpCode(), clientIp);
        return completeLogin(user, clientIp, "LOGIN");
    }

    public SessionResponse portalSignIn(PortalLoginRequest req, String clientIp) {
        Optional<AppUserEntity> found = userRepository.findByEmailIgnoreCaseAndPortalInstitutionCodeIgnoreCase(
                req.email().trim(), req.institutionCode().trim());
        AppUserEntity user = authenticate(found, req.password(), clientIp, "PORTAL_LOGIN", true);
        verifyMfaIfEnrolled(user, req.totpCode(), clientIp);
        return completeLogin(user, clientIp, "PORTAL_LOGIN");
    }

    private AppUserEntity authenticate(Optional<AppUserEntity> found, String password, String clientIp,
                                       String action, boolean portal) {
        String ipKey = "ip:" + clientIp;
        throttle.check(ipKey);
        if (found.isEmpty()) {
            passwordEncoder.matches(password, dummyHash);
            throttle.recordFailure(ipKey);
            auditService.recordAuth(null, null, null, action + "_FAILURE", "DENIED", "Unknown account");
            throw new BadRequestException(GENERIC_LOGIN_ERROR);
        }
        AppUserEntity user = found.get();
        boolean passwordOk = passwordEncoder.matches(password, user.getPasswordHash());
        boolean locked = user.getLockedUntil() != null && user.getLockedUntil().isAfter(Instant.now());
        boolean rightRealm = RoleKey.fromKey(user.getRoleKey()).isInstitutionRole() == portal;
        if (locked) {
            throttle.recordFailure(ipKey);
            audit(user, action + "_FAILURE", "DENIED", "Account locked");
            throw new BadRequestException(GENERIC_LOGIN_ERROR);
        }
        if (!passwordOk) {
            registerFailure(user, ipKey, action, "Bad password");
            throw new BadRequestException(GENERIC_LOGIN_ERROR);
        }
        if (!user.isActive() || !rightRealm) {
            throttle.recordFailure(ipKey);
            audit(user, action + "_FAILURE", "DENIED", !user.isActive() ? "Account suspended" : "Wrong sign-in realm");
            throw new BadRequestException(GENERIC_LOGIN_ERROR);
        }
        return user;
    }

    private void verifyMfaIfEnrolled(AppUserEntity user, String totpCode, String clientIp) {
        if (!(user.isMfaEnabled() && user.isMfaVerified())) {
            return;
        }
        if (totpCode == null || totpCode.isBlank()) {
            throw new BadRequestException("MFA_REQUIRED: 6-digit authenticator app code is required");
        }
        if (!acceptTotp(user, user.getMfaSecret(), totpCode)) {
            registerFailure(user, "ip:" + clientIp, "MFA_LOGIN", "Invalid or replayed TOTP code");
            throw new BadRequestException("Invalid authenticator app code");
        }
        userRepository.save(user);
    }

    private SessionResponse completeLogin(AppUserEntity user, String clientIp, String action) {
        user.setFailedLoginAttempts(0);
        user.setLockedUntil(null);
        userRepository.save(user);
        throttle.reset("ip:" + clientIp);
        audit(user, action + "_SUCCESS", "SUCCESS", "Signed in");
        return buildSession(user, null);
    }

    private void registerFailure(AppUserEntity user, String throttleKey, String action, String reason) {
        throttle.recordFailure(throttleKey);
        user.setFailedLoginAttempts(user.getFailedLoginAttempts() + 1);
        if (user.getFailedLoginAttempts() >= lockoutMaxAttempts) {
            user.setLockedUntil(Instant.now().plus(lockoutDuration));
            user.setFailedLoginAttempts(0);
            audit(user, "ACCOUNT_LOCKED", "DENIED", "Locked for " + lockoutDuration.toMinutes() + " minutes");
        }
        userRepository.save(user);
        audit(user, action + "_FAILURE", "DENIED", reason);
    }

    /** Accepts a code only if it matches and its time step is newer than the last accepted one. */
    private boolean acceptTotp(AppUserEntity user, String secret, String code) {
        OptionalLong step = totpService.matchStep(secret, code);
        if (step.isEmpty()) {
            return false;
        }
        if (user.getLastTotpStep() != null && step.getAsLong() <= user.getLastTotpStep()) {
            audit(user, "MFA_REPLAY_REJECTED", "DENIED", "TOTP code reused");
            return false;
        }
        user.setLastTotpStep(step.getAsLong());
        return true;
    }

    // ---------------------------------------------------------------- session / tokens

    @Transactional(readOnly = true)
    public SessionResponse currentSession(UUID userId) {
        AppUserEntity user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));
        return buildSession(user, null, false);
    }

    @Transactional(noRollbackFor = UnauthenticatedException.class)
    public SessionResponse refresh(String rawRefreshToken) {
        RefreshTokenEntity current = refreshTokenRepository.findByTokenHash(sha256(rawRefreshToken))
                .orElseThrow(() -> new UnauthenticatedException("Invalid refresh token"));
        Instant now = Instant.now();
        if (current.getRevokedAt() != null) {
            refreshTokenRepository.revokeFamily(current.getFamilyId(), now);
            auditService.recordAuth(current.getUserId(), null, null, "REFRESH_TOKEN_REUSE", "DENIED",
                    "Rotated refresh token presented again; session family revoked");
            throw new UnauthenticatedException("Refresh token has been revoked");
        }
        if (current.getExpiresAt().isBefore(now)) {
            throw new UnauthenticatedException("Refresh token has expired");
        }
        AppUserEntity user = userRepository.findById(current.getUserId())
                .filter(AppUserEntity::isActive)
                .orElseThrow(() -> new UnauthenticatedException("Account is not active"));
        current.setRevokedAt(now);
        SessionResponse session = buildSession(user, current.getFamilyId());
        refreshTokenRepository.findByTokenHash(sha256(session.refreshToken()))
                .ifPresent(next -> current.setReplacedBy(next.getId()));
        refreshTokenRepository.save(current);
        return session;
    }

    @Transactional
    public void logout(AuthenticatedActor actor, LogoutRequest req) {
        Instant now = Instant.now();
        if (req != null && req.allSessions()) {
            AppUserEntity user = userRepository.findById(actor.userId())
                    .orElseThrow(() -> new ResourceNotFoundException("User not found"));
            user.bumpTokenVersion();
            userRepository.save(user);
            refreshTokenRepository.revokeAllForUser(actor.userId(), now);
        } else if (req != null && req.refreshToken() != null && !req.refreshToken().isBlank()) {
            refreshTokenRepository.findByTokenHash(sha256(req.refreshToken()))
                    .filter(t -> t.getUserId().equals(actor.userId()))
                    .ifPresent(t -> refreshTokenRepository.revokeFamily(t.getFamilyId(), now));
        }
        auditService.recordAuth(actor.userId(), actor.fullName(), actor.role().getKey(), "LOGOUT", "SUCCESS",
                req != null && req.allSessions() ? "All sessions revoked" : "Session ended");
    }

    private SessionResponse buildSession(AppUserEntity user, UUID refreshFamily) {
        return buildSession(user, refreshFamily, true);
    }

    private SessionResponse buildSession(AppUserEntity user, UUID refreshFamily, boolean issueRefresh) {
        boolean passwordChange = user.isMustChangePassword();
        boolean mfaEnrol = !passwordChange && mfaEnrolmentRequired(user);
        String scope = passwordChange ? JwtService.SCOPE_PASSWORD_CHANGE
                : mfaEnrol ? JwtService.SCOPE_MFA_ENROL : null;
        String token = jwtService.generateToken(user, scope);
        String refreshToken = null;
        if (issueRefresh && scope == null) {
            refreshToken = randomToken();
            refreshTokenRepository.save(new RefreshTokenEntity(user.getId(),
                    refreshFamily != null ? refreshFamily : UUID.randomUUID(),
                    sha256(refreshToken), Instant.now().plus(refreshTtl)));
        }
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
        return new SessionResponse(token, userDto, jurisdictions, refreshToken,
                jwtService.getExpirationMs() / 1000, mfaEnrol, passwordChange);
    }

    /** Regulator roles must enrol MFA when enforcement is on and the mfa.requiredForRegulators setting is true. */
    boolean mfaEnrolmentRequired(AppUserEntity user) {
        if (!mfaEnforcementEnabled || RoleKey.fromKey(user.getRoleKey()).isInstitutionRole()
                || (user.isMfaEnabled() && user.isMfaVerified())) {
            return false;
        }
        List<String> values = jdbc.queryForList(
                "select setting_value from system_settings where setting_key = ?", String.class,
                "mfa.requiredForRegulators");
        return values.isEmpty() || Boolean.parseBoolean(values.getFirst().trim());
    }

    // ---------------------------------------------------------------- MFA

    @Transactional
    public MfaSetupResponse setupMfa(UUID userId, String currentCode) {
        AppUserEntity user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));
        throttle.check("totp:" + userId);
        if (user.isMfaVerified()) {
            if (currentCode == null || currentCode.isBlank() || !acceptTotp(user, user.getMfaSecret(), currentCode)) {
                throttle.recordFailure("totp:" + userId);
                auditService.recordAuth(user.getId(), user.getFullName(), user.getRoleKey(),
                        "MFA_REENROL_DENIED", "DENIED", "Re-enrolment without a valid current code");
                throw new BadRequestException("MFA is already verified; provide the current authenticator code to re-enrol");
            }
        }
        // Reuse an unconfirmed secret: a page reload (or a duplicate request) must not invalidate
        // the key the user may already have added to their authenticator app.
        String pending = user.getMfaPendingSecret();
        if (pending == null || pending.isBlank()) {
            pending = totpService.generateSecret();
            user.setMfaPendingSecret(pending);
            userRepository.save(user);
        }
        auditService.recordAuth(user.getId(), user.getFullName(), user.getRoleKey(), "MFA_SETUP_STARTED", "SUCCESS", null);
        String uri = totpService.buildOtpAuthUri(MFA_ISSUER, user.getEmail(), pending);
        return new MfaSetupResponse(pending, uri, MFA_ISSUER, user.getEmail());
    }

    @Transactional(noRollbackFor = BadRequestException.class)
    public MfaStatusResponse verifyMfaSetup(UUID userId, String code) {
        AppUserEntity user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));
        throttle.check("totp:" + userId);
        String candidate = user.getMfaPendingSecret() != null ? user.getMfaPendingSecret() : user.getMfaSecret();
        if (candidate == null || candidate.isBlank()) {
            throw new BadRequestException("MFA setup has not been initiated");
        }
        if (!acceptTotp(user, candidate, code)) {
            throttle.recordFailure("totp:" + userId);
            auditService.recordAuth(user.getId(), user.getFullName(), user.getRoleKey(), "MFA_VERIFY_FAILED", "DENIED", null);
            throw new BadRequestException("Invalid authenticator verification code");
        }
        user.setMfaSecret(candidate);
        user.setMfaPendingSecret(null);
        user.setMfaEnabled(true);
        user.setMfaVerified(true);
        userRepository.save(user);
        throttle.reset("totp:" + userId);
        auditService.recordAuth(user.getId(), user.getFullName(), user.getRoleKey(), "MFA_ENABLED", "SUCCESS", null);
        return new MfaStatusResponse(true, true, "Authenticator app MFA verified and enabled.");
    }

    @Transactional(noRollbackFor = BadRequestException.class)
    public MfaStatusResponse disableMfa(UUID userId, String code) {
        AppUserEntity user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));
        throttle.check("totp:" + userId);
        if (user.isMfaVerified() && !acceptTotp(user, user.getMfaSecret(), code)) {
            throttle.recordFailure("totp:" + userId);
            auditService.recordAuth(user.getId(), user.getFullName(), user.getRoleKey(), "MFA_DISABLE_DENIED", "DENIED", null);
            throw new BadRequestException("Invalid authenticator verification code");
        }
        user.setMfaEnabled(false);
        user.setMfaVerified(false);
        user.setMfaSecret(null);
        user.setMfaPendingSecret(null);
        userRepository.save(user);
        auditService.recordAuth(user.getId(), user.getFullName(), user.getRoleKey(), "MFA_DISABLED", "SUCCESS", null);
        return new MfaStatusResponse(false, false, "Authenticator app MFA disabled.");
    }

    // ---------------------------------------------------------------- passwords

    @Transactional
    public SessionResponse changePassword(UUID userId, ChangePasswordRequest req) {
        AppUserEntity user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));
        if (!passwordEncoder.matches(req.currentPassword(), user.getPasswordHash())) {
            throw new BadRequestException("Current password is incorrect");
        }
        PasswordPolicy.validate(req.newPassword());
        if (passwordEncoder.matches(req.newPassword(), user.getPasswordHash())) {
            throw new BadRequestException("New password must differ from the current password");
        }
        setNewPassword(user, req.newPassword());
        auditService.recordAuth(user.getId(), user.getFullName(), user.getRoleKey(), "PASSWORD_CHANGED", "SUCCESS", null);
        return buildSession(user, null);
    }

    public PasswordResetResponse requestPasswordReset(String email, String clientIp) {
        String key = "reset:" + clientIp;
        throttle.check(key);
        throttle.recordFailure(key);
        userRepository.findByEmailIgnoreCase(email.trim())
                .filter(AppUserEntity::isActive)
                .ifPresent(user -> {
                    String raw = issueResetToken(user);
                    emailNotificationService.sendPasswordResetEmail(user, raw);
                    auditService.recordAuth(user.getId(), user.getFullName(), user.getRoleKey(),
                            "PASSWORD_RESET_REQUESTED", "SUCCESS", null);
                });
        return new PasswordResetResponse(
                true,
                "If an account exists for " + email.trim() + ", password reset instructions have been queued."
        );
    }

    /** Creates a single-use, 30-minute reset token and returns the raw value (only its hash is stored). */
    @Transactional
    public String issueResetToken(AppUserEntity user) {
        String raw = randomToken();
        resetTokenRepository.save(new PasswordResetTokenEntity(user.getId(), sha256(raw),
                Instant.now().plus(Duration.ofMinutes(30))));
        return raw;
    }

    @Transactional
    public PasswordResetResponse confirmPasswordReset(PasswordResetConfirmRequest req) {
        PasswordResetTokenEntity token = resetTokenRepository.findByTokenHash(sha256(req.token()))
                .filter(t -> t.getUsedAt() == null && t.getExpiresAt().isAfter(Instant.now()))
                .orElseThrow(() -> new BadRequestException("Invalid or expired reset token"));
        PasswordPolicy.validate(req.newPassword());
        AppUserEntity user = userRepository.findById(token.getUserId())
                .orElseThrow(() -> new BadRequestException("Invalid or expired reset token"));
        token.setUsedAt(Instant.now());
        resetTokenRepository.save(token);
        setNewPassword(user, req.newPassword());
        auditService.recordAuth(user.getId(), user.getFullName(), user.getRoleKey(), "PASSWORD_RESET_COMPLETED", "SUCCESS", null);
        return new PasswordResetResponse(true, "Password updated. Sign in with your new password.");
    }

    private void setNewPassword(AppUserEntity user, String newPassword) {
        user.setPasswordHash(passwordEncoder.encode(newPassword));
        user.setMustChangePassword(false);
        user.setFailedLoginAttempts(0);
        user.setLockedUntil(null);
        user.bumpTokenVersion();
        userRepository.save(user);
        refreshTokenRepository.revokeAllForUser(user.getId(), Instant.now());
    }

    // ---------------------------------------------------------------- helpers

    private void audit(AppUserEntity user, String action, String outcome, String detail) {
        auditService.recordAuth(user.getId(), user.getFullName(), user.getRoleKey(), action, outcome, detail);
    }

    private static String randomToken() {
        byte[] bytes = new byte[32];
        RANDOM.nextBytes(bytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }

    static String sha256(String raw) {
        try {
            return HexFormat.of().formatHex(
                    MessageDigest.getInstance("SHA-256").digest(raw.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }
}
