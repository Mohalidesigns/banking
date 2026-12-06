package com.banking.backend.examination;

import jakarta.persistence.Version;
import com.banking.backend.common.domain.AuditableEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;

import java.time.LocalDate;
import java.util.UUID;

@Entity
@Table(name = "supervisory_findings")
public class SupervisoryFindingEntity extends AuditableEntity {

    /** Optimistic lock; concurrent edits surface as 409 via GlobalExceptionHandler. */
    @Version
    @Column(name = "lock_version", nullable = false)
    private long lockVersion;

    @Column(nullable = false, unique = true, length = 40)
    private String reference;

    @Column(name = "examination_id")
    private UUID examinationId;

    @Column(name = "examination_ref", length = 40)
    private String examinationRef;

    @Column(name = "institution_id", nullable = false)
    private UUID institutionId;

    @Column(name = "institution_name", nullable = false, length = 180)
    private String institutionName;

    @Column(nullable = false, length = 220)
    private String title;

    @Column(name = "institution_facing_summary", nullable = false, columnDefinition = "TEXT")
    private String institutionFacingSummary;

    @Column(name = "five_cs_json", nullable = false, columnDefinition = "TEXT")
    private String fiveCsJson = "{}";

    @Column(nullable = false, length = 24)
    private String severity;

    @Column(nullable = false, length = 64)
    private String domain;

    @Column(nullable = false, length = 32)
    private String status;

    @Column(name = "raised_by_name", nullable = false, length = 160)
    private String raisedByName;

    @Column(name = "due_date", nullable = false)
    private LocalDate dueDate;

    public String getReference() { return reference; }
    public void setReference(String reference) { this.reference = reference; }
    public UUID getExaminationId() { return examinationId; }
    public void setExaminationId(UUID examinationId) { this.examinationId = examinationId; }
    public String getExaminationRef() { return examinationRef; }
    public void setExaminationRef(String examinationRef) { this.examinationRef = examinationRef; }
    public UUID getInstitutionId() { return institutionId; }
    public void setInstitutionId(UUID institutionId) { this.institutionId = institutionId; }
    public String getInstitutionName() { return institutionName; }
    public void setInstitutionName(String institutionName) { this.institutionName = institutionName; }
    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }
    public String getInstitutionFacingSummary() { return institutionFacingSummary; }
    public void setInstitutionFacingSummary(String institutionFacingSummary) { this.institutionFacingSummary = institutionFacingSummary; }
    public String getFiveCsJson() { return fiveCsJson; }
    public void setFiveCsJson(String fiveCsJson) { this.fiveCsJson = fiveCsJson; }
    public String getSeverity() { return severity; }
    public void setSeverity(String severity) { this.severity = severity; }
    public String getDomain() { return domain; }
    public void setDomain(String domain) { this.domain = domain; }
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
    public String getRaisedByName() { return raisedByName; }
    public void setRaisedByName(String raisedByName) { this.raisedByName = raisedByName; }
    public LocalDate getDueDate() { return dueDate; }
    public void setDueDate(LocalDate dueDate) { this.dueDate = dueDate; }
}
