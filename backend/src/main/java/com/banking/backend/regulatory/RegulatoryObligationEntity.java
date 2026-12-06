package com.banking.backend.regulatory;

import jakarta.persistence.Version;
import com.banking.backend.common.domain.AuditableEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;

import java.time.LocalDate;
import java.util.UUID;

@Entity
@Table(name = "regulatory_obligations")
public class RegulatoryObligationEntity extends AuditableEntity {

    /** Optimistic lock; concurrent edits surface as 409 via GlobalExceptionHandler. */
    @Version
    @Column(name = "lock_version", nullable = false)
    private long lockVersion;

    @Column(nullable = false, unique = true, length = 40)
    private String reference;

    @Column(name = "framework_id", nullable = false)
    private UUID frameworkId;

    @Column(name = "framework_code", nullable = false, length = 32)
    private String frameworkCode;

    @Column(nullable = false, length = 220)
    private String title;

    @Column(nullable = false, length = 32)
    private String frequency;

    @Column(name = "applicable_categories", nullable = false, length = 200)
    private String applicableCategories;

    @Column(name = "compliance_status", nullable = false, length = 32)
    private String complianceStatus;

    @Column(name = "owner_team", nullable = false, length = 120)
    private String ownerTeam;

    @Column(name = "next_due_date", nullable = false)
    private LocalDate nextDueDate;

    public String getReference() { return reference; }
    public void setReference(String reference) { this.reference = reference; }
    public UUID getFrameworkId() { return frameworkId; }
    public void setFrameworkId(UUID frameworkId) { this.frameworkId = frameworkId; }
    public String getFrameworkCode() { return frameworkCode; }
    public void setFrameworkCode(String frameworkCode) { this.frameworkCode = frameworkCode; }
    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }
    public String getFrequency() { return frequency; }
    public void setFrequency(String frequency) { this.frequency = frequency; }
    public String getApplicableCategories() { return applicableCategories; }
    public void setApplicableCategories(String applicableCategories) { this.applicableCategories = applicableCategories; }
    public String getComplianceStatus() { return complianceStatus; }
    public void setComplianceStatus(String complianceStatus) { this.complianceStatus = complianceStatus; }
    public String getOwnerTeam() { return ownerTeam; }
    public void setOwnerTeam(String ownerTeam) { this.ownerTeam = ownerTeam; }
    public LocalDate getNextDueDate() { return nextDueDate; }
    public void setNextDueDate(LocalDate nextDueDate) { this.nextDueDate = nextDueDate; }
}
