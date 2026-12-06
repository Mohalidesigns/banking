package com.banking.backend.specialist;

import jakarta.persistence.Version;
import com.banking.backend.common.domain.AuditableEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;

import java.util.UUID;

@Entity
@Table(name = "specialist_assessments")
public class SpecialistAssessmentEntity extends AuditableEntity {

    /** Optimistic lock; concurrent edits surface as 409 via GlobalExceptionHandler. */
    @Version
    @Column(name = "lock_version", nullable = false)
    private long lockVersion;

    @Column(nullable = false, unique = true, length = 40)
    private String reference;

    @Column(nullable = false, length = 32)
    private String domain;

    @Column(name = "institution_id", nullable = false)
    private UUID institutionId;

    @Column(name = "institution_name", nullable = false, length = 180)
    private String institutionName;

    @Column(nullable = false, length = 220)
    private String title;

    @Column(nullable = false, length = 32)
    private String status;

    @Column(name = "lead_specialist_name", nullable = false, length = 160)
    private String leadSpecialistName;

    @Column(name = "risk_rating", nullable = false, length = 24)
    private String riskRating;

    @Column(name = "checklist_summary", nullable = false, columnDefinition = "TEXT")
    private String checklistSummary;

    @Column(name = "report_draft", columnDefinition = "TEXT")
    private String reportDraft;

    public String getReference() { return reference; }
    public void setReference(String reference) { this.reference = reference; }
    public String getDomain() { return domain; }
    public void setDomain(String domain) { this.domain = domain; }
    public UUID getInstitutionId() { return institutionId; }
    public void setInstitutionId(UUID institutionId) { this.institutionId = institutionId; }
    public String getInstitutionName() { return institutionName; }
    public void setInstitutionName(String institutionName) { this.institutionName = institutionName; }
    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
    public String getLeadSpecialistName() { return leadSpecialistName; }
    public void setLeadSpecialistName(String leadSpecialistName) { this.leadSpecialistName = leadSpecialistName; }
    public String getRiskRating() { return riskRating; }
    public void setRiskRating(String riskRating) { this.riskRating = riskRating; }
    public String getChecklistSummary() { return checklistSummary; }
    public void setChecklistSummary(String checklistSummary) { this.checklistSummary = checklistSummary; }
    public String getReportDraft() { return reportDraft; }
    public void setReportDraft(String reportDraft) { this.reportDraft = reportDraft; }
}
