package com.banking.backend.enforcement;

import jakarta.persistence.Version;
import com.banking.backend.common.domain.AuditableEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;

import java.util.UUID;

@Entity
@Table(name = "enforcement_cases")
public class EnforcementCaseEntity extends AuditableEntity {

    /** Optimistic lock; concurrent edits surface as 409 via GlobalExceptionHandler. */
    @Version
    @Column(name = "lock_version", nullable = false)
    private long lockVersion;

    @Column(nullable = false, unique = true, length = 40)
    private String reference;

    @Column(name = "institution_id", nullable = false)
    private UUID institutionId;

    @Column(name = "institution_name", nullable = false, length = 180)
    private String institutionName;

    @Column(nullable = false, length = 220)
    private String title;

    @Column(nullable = false, length = 24)
    private String severity;

    @Column(nullable = false, length = 32)
    private String status;

    @Column(name = "lead_officer_name", nullable = false, length = 160)
    private String leadOfficerName;

    @Column(name = "linked_directive_ref", length = 40)
    private String linkedDirectiveRef;

    @Column(name = "linked_finding_ref", length = 40)
    private String linkedFindingRef;

    @Column(nullable = false, columnDefinition = "TEXT")
    private String summary;

    public String getReference() { return reference; }
    public void setReference(String reference) { this.reference = reference; }
    public UUID getInstitutionId() { return institutionId; }
    public void setInstitutionId(UUID institutionId) { this.institutionId = institutionId; }
    public String getInstitutionName() { return institutionName; }
    public void setInstitutionName(String institutionName) { this.institutionName = institutionName; }
    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }
    public String getSeverity() { return severity; }
    public void setSeverity(String severity) { this.severity = severity; }
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
    public String getLeadOfficerName() { return leadOfficerName; }
    public void setLeadOfficerName(String leadOfficerName) { this.leadOfficerName = leadOfficerName; }
    public String getLinkedDirectiveRef() { return linkedDirectiveRef; }
    public void setLinkedDirectiveRef(String linkedDirectiveRef) { this.linkedDirectiveRef = linkedDirectiveRef; }
    public String getLinkedFindingRef() { return linkedFindingRef; }
    public void setLinkedFindingRef(String linkedFindingRef) { this.linkedFindingRef = linkedFindingRef; }
    public String getSummary() { return summary; }
    public void setSummary(String summary) { this.summary = summary; }
}
