package com.banking.backend.admin;

import com.banking.backend.auth.AppUserEntity;
import com.banking.backend.auth.AppUserRepository;
import com.banking.backend.auth.AuthenticatedActor;
import com.banking.backend.auth.JurisdictionRepository;
import com.banking.backend.auth.RoleKey;
import com.banking.backend.auth.TotpService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.util.UUID;

/**
 * One-time bootstrapper for the initial System Administrator account in non-seeded
 * environments (e.g. production), driven by APP_BOOTSTRAP_ADMIN_EMAIL and
 * APP_BOOTSTRAP_ADMIN_PASSWORD. No-op when unset or once a system-administrator exists.
 */
@Component
public class AdminBootstrapInitializer implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(AdminBootstrapInitializer.class);
    private static final int MIN_BOOTSTRAP_PASSWORD_LEN = 12;

    private final AppUserRepository userRepository;
    private final JurisdictionRepository jurisdictionRepository;
    private final PasswordEncoder passwordEncoder;
    private final TotpService totpService;
    private final AuditService auditService;
    private final String bootstrapEmail;
    private final String bootstrapPassword;
    private final String bootstrapName;

    public AdminBootstrapInitializer(
            AppUserRepository userRepository,
            JurisdictionRepository jurisdictionRepository,
            PasswordEncoder passwordEncoder,
            TotpService totpService,
            AuditService auditService,
            @Value("${app.bootstrap.admin-email:}") String bootstrapEmail,
            @Value("${app.bootstrap.admin-password:}") String bootstrapPassword,
            @Value("${app.bootstrap.admin-name:System Administrator}") String bootstrapName
    ) {
        this.userRepository = userRepository;
        this.jurisdictionRepository = jurisdictionRepository;
        this.passwordEncoder = passwordEncoder;
        this.totpService = totpService;
        this.auditService = auditService;
        this.bootstrapEmail = bootstrapEmail;
        this.bootstrapPassword = bootstrapPassword;
        this.bootstrapName = bootstrapName;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        bootstrapIfNeeded();
    }

    @Transactional
    public boolean bootstrapIfNeeded() {
        if (bootstrapEmail == null || bootstrapEmail.isBlank()) {
            return false;
        }
        if (bootstrapPassword == null || bootstrapPassword.length() < MIN_BOOTSTRAP_PASSWORD_LEN) {
            throw new IllegalStateException(
                    "APP_BOOTSTRAP_ADMIN_PASSWORD must be at least " + MIN_BOOTSTRAP_PASSWORD_LEN
                            + " characters when APP_BOOTSTRAP_ADMIN_EMAIL is set"
            );
        }
        String normalizedEmail = bootstrapEmail.trim().toLowerCase();
        if (userRepository.existsByRoleKey(RoleKey.SYSTEM_ADMINISTRATOR.getKey())
                || userRepository.findByEmailIgnoreCase(normalizedEmail).isPresent()) {
            log.info("Skipping System Administrator bootstrap: an administrator or matching email already exists");
            return false;
        }

        String displayName = (bootstrapName == null || bootstrapName.isBlank())
                ? "System Administrator"
                : bootstrapName.trim();

        AppUserEntity admin = new AppUserEntity();
        admin.setId(UUID.randomUUID());
        admin.setStaffId("REG-000");
        admin.setFullName(displayName);
        admin.setEmail(normalizedEmail);
        admin.setInitials(computeInitials(displayName));
        admin.setJobTitle("System Administrator");
        admin.setRoleKey(RoleKey.SYSTEM_ADMINISTRATOR.getKey());
        admin.setPasswordHash(passwordEncoder.encode(bootstrapPassword));
        admin.setActive(true);
        admin.setMfaEnabled(true);
        admin.setMfaVerified(false);
        admin.setMfaSecret(totpService.generateSecret());
        admin.getJurisdictions().addAll(jurisdictionRepository.findAllByActiveTrueOrderByCodeAsc());

        AppUserEntity saved = userRepository.save(admin);
        AuthenticatedActor systemActor = new AuthenticatedActor(
                saved.getId(), saved.getFullName(), saved.getEmail(), RoleKey.SYSTEM_ADMINISTRATOR, null, null
        );
        auditService.record(
                systemActor,
                "SYSTEM_ADMIN_BOOTSTRAPPED",
                "User",
                saved.getId().toString(),
                "Bootstrapped initial System Administrator " + saved.getEmail()
        );
        log.info("Bootstrapped initial System Administrator account for {}", saved.getEmail());
        return true;
    }

    private static String computeInitials(String fullName) {
        String[] parts = fullName.trim().split("\\s+");
        if (parts.length == 0) return "SA";
        if (parts.length == 1) return parts[0].substring(0, Math.min(2, parts[0].length())).toUpperCase();
        return ("" + parts[0].charAt(0) + parts[parts.length - 1].charAt(0)).toUpperCase();
    }
}
