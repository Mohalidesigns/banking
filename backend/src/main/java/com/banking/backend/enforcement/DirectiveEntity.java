package com.banking.backend.enforcement;

import jakarta.persistence.Version;
import com.banking.backend.common.domain.AuditableEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;

import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

@Entity
@Table(name = "regulatory_directives")
public class DirectiveEntity extends AuditableEntity {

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

    @Column(name = "directive_type", nullable = false, length = 64)
    private String directiveType;

    @Column(nullable = false, length = 32)
    private String status;

    @Column(nullable = false, length = 24)
    private String severity;

    @Column(nullable = false, columnDefinition = "TEXT")
    private String summary;

    @Column(nullable = false, columnDefinition = "TEXT")
    private String citations;

    @Column(name = "required_actions", nullable = false, columnDefinition = "TEXT")
    private String requiredActions;

    @Column(name = "issue_date")
    private LocalDate issueDate;

    @Column(name = "response_deadline")
    private LocalDate responseDeadline;

    @Column(name = "issued_by_name", length = 160)
    private String issuedByName;

    @Column(name = "acknowledged_at")
    private Instant acknowledgedAt;

    @Column(name = "acknowledged_by_name", length = 160)
    private String acknowledgedByName;

    @Column(name = "institution_resp_position", length = 64)
    private String institutionRespPosition;

    @Column(name = "institution_resp_text", columnDefinition = "TEXT")
    private String institutionRespText;

    @Column(name = "responded_at")
    private Instant respondedAt;

    public String getReference() { return reference; }
    public void setReference(String reference) { this.reference = reference; }
    public UUID getInstitutionId() { return institutionId; }
    public void setInstitutionId(UUID institutionId) { this.institutionId = institutionId; }
    public String getInstitutionName() { return institutionName; }
    public void setInstitutionName(String institutionName) { this.institutionName = institutionName; }
    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }
    public String getDirectiveType() { return directiveType; }
    public void setDirectiveType(String directiveType) { this.directiveType = directiveType; }
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
    public String getSeverity() { return severity; }
    public void setSeverity(String severity) { this.severity = severity; }
    public String getSummary() { return summary; }
    public void setSummary(String summary) { this.summary = summary; }
    public String getCitations() { return citations; }
    public void setCitations(String citations) { this.citations = citations; }
    public String getRequiredActions() { return requiredActions; }
    public void setRequiredActions(String requiredActions) { this.requiredActions = requiredActions; }
    public LocalDate getIssueDate() { return issueDate; }
    public void setIssueDate(LocalDate issueDate) { this.issueDate = issueDate; }
    public LocalDate getResponseDeadline() { return responseDeadline; }
    public void setResponseDeadline(LocalDate responseDeadline) { this.responseDeadline = responseDeadline; }
    public String getIssuedByName() { return issuedByName; }
    public void setIssuedByName(String issuedByName) { this.issuedByName = issuedByName; }
    public Instant getAcknowledgedAt() { return acknowledgedAt; }
    public void setAcknowledgedAt(Instant acknowledgedAt) { this.acknowledgedAt = acknowledgedAt; }
    public String getAcknowledgedByName() { return acknowledgedByName; }
    public void setAcknowledgedByName(String acknowledgedByName) { this.acknowledgedByName = acknowledgedByName; }
    public String getInstitutionRespPosition() { return institutionRespPosition; }
    public void setInstitutionRespPosition(String institutionRespPosition) { this.institutionRespPosition = institutionRespPosition; }
    public String getInstitutionRespText() { return institutionRespText; }
    public void setInstitutionRespText(String institutionRespText) { this.institutionRespText = institutionRespText; }
    public Instant getRespondedAt() { return respondedAt; }
    public void setRespondedAt(Instant respondedAt) { this.respondedAt = respondedAt; }
}
