package com.banking.backend.auth;

import com.banking.backend.common.domain.AuditableEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.JoinTable;
import jakarta.persistence.ManyToMany;
import jakarta.persistence.Table;

import java.util.LinkedHashSet;
import java.util.Set;
import java.util.UUID;

@Entity
@Table(name = "app_users")
public class AppUserEntity extends AuditableEntity {

    @Column(name = "staff_id", nullable = false, unique = true, length = 32)
    private String staffId;

    @Column(name = "full_name", nullable = false, length = 160)
    private String fullName;

    @Column(nullable = false, unique = true, length = 180)
    private String email;

    @Column(nullable = false, length = 8)
    private String initials;

    @Column(name = "job_title", nullable = false, length = 160)
    private String jobTitle;

    @Column(name = "role_key", nullable = false, length = 64)
    private String roleKey;

    @Column(name = "password_hash", nullable = false, length = 120)
    private String passwordHash;

    @Column(nullable = false)
    private boolean active = true;

    @Column(name = "mfa_enabled", nullable = false)
    private boolean mfaEnabled = true;

    @Column(name = "mfa_secret", length = 64)
    private String mfaSecret;

    @Column(name = "mfa_verified", nullable = false)
    private boolean mfaVerified = false;

    @Column(name = "token_version", nullable = false)
    private int tokenVersion;

    @Column(name = "last_totp_step")
    private Long lastTotpStep;

    @Column(name = "mfa_pending_secret", length = 64)
    private String mfaPendingSecret;

    @Column(name = "must_change_password", nullable = false)
    private boolean mustChangePassword;

    @Column(name = "failed_login_attempts", nullable = false)
    private int failedLoginAttempts;

    @Column(name = "locked_until")
    private java.time.Instant lockedUntil;

    @Column(name = "portal_institution_id")
    private UUID portalInstitutionId;

    @Column(name = "portal_institution_code", length = 32)
    private String portalInstitutionCode;

    @Column(name = "portal_institution_name", length = 180)
    private String portalInstitutionName;

    @ManyToMany(fetch = FetchType.EAGER)
    @JoinTable(
            name = "user_jurisdictions",
            joinColumns = @JoinColumn(name = "user_id"),
            inverseJoinColumns = @JoinColumn(name = "jurisdiction_id")
    )
    private Set<JurisdictionEntity> jurisdictions = new LinkedHashSet<>();

    public String getStaffId() { return staffId; }
    public void setStaffId(String staffId) { this.staffId = staffId; }
    public String getFullName() { return fullName; }
    public void setFullName(String fullName) { this.fullName = fullName; }
    public String getEmail() { return email; }
    public void setEmail(String email) { this.email = email; }
    public String getInitials() { return initials; }
    public void setInitials(String initials) { this.initials = initials; }
    public String getJobTitle() { return jobTitle; }
    public void setJobTitle(String jobTitle) { this.jobTitle = jobTitle; }
    public String getRoleKey() { return roleKey; }
    public void setRoleKey(String roleKey) { this.roleKey = roleKey; }
    public String getPasswordHash() { return passwordHash; }
    public void setPasswordHash(String passwordHash) { this.passwordHash = passwordHash; }
    public boolean isActive() { return active; }
    public void setActive(boolean active) { this.active = active; }
    public boolean isMfaEnabled() { return mfaEnabled; }
    public void setMfaEnabled(boolean mfaEnabled) { this.mfaEnabled = mfaEnabled; }
    public String getMfaSecret() { return mfaSecret; }
    public void setMfaSecret(String mfaSecret) { this.mfaSecret = mfaSecret; }
    public boolean isMfaVerified() { return mfaVerified; }
    public void setMfaVerified(boolean mfaVerified) { this.mfaVerified = mfaVerified; }
    public UUID getPortalInstitutionId() { return portalInstitutionId; }
    public void setPortalInstitutionId(UUID portalInstitutionId) { this.portalInstitutionId = portalInstitutionId; }
    public String getPortalInstitutionCode() { return portalInstitutionCode; }
    public void setPortalInstitutionCode(String portalInstitutionCode) { this.portalInstitutionCode = portalInstitutionCode; }
    public String getPortalInstitutionName() { return portalInstitutionName; }
    public void setPortalInstitutionName(String portalInstitutionName) { this.portalInstitutionName = portalInstitutionName; }
    public Set<JurisdictionEntity> getJurisdictions() { return jurisdictions; }

    public int getTokenVersion() { return tokenVersion; }
    /** Invalidates every access token issued so far (suspension, role/password change, logout-all). */
    public void bumpTokenVersion() { this.tokenVersion++; }
    public Long getLastTotpStep() { return lastTotpStep; }
    public void setLastTotpStep(Long lastTotpStep) { this.lastTotpStep = lastTotpStep; }
    public String getMfaPendingSecret() { return mfaPendingSecret; }
    public void setMfaPendingSecret(String mfaPendingSecret) { this.mfaPendingSecret = mfaPendingSecret; }
    public boolean isMustChangePassword() { return mustChangePassword; }
    public void setMustChangePassword(boolean mustChangePassword) { this.mustChangePassword = mustChangePassword; }
    public int getFailedLoginAttempts() { return failedLoginAttempts; }
    public void setFailedLoginAttempts(int failedLoginAttempts) { this.failedLoginAttempts = failedLoginAttempts; }
    public java.time.Instant getLockedUntil() { return lockedUntil; }
    public void setLockedUntil(java.time.Instant lockedUntil) { this.lockedUntil = lockedUntil; }
}
