package com.banking.backend.surveillance;

import jakarta.persistence.Version;
import com.banking.backend.common.domain.AuditableEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;

import java.util.UUID;

@Entity
@Table(name = "early_warning_alerts")
public class EarlyWarningAlertEntity extends AuditableEntity {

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

    @Column(name = "source_return_ref", length = 40)
    private String sourceReturnRef;

    @Column(name = "indicator_code", nullable = false, length = 24)
    private String indicatorCode;

    @Column(nullable = false, length = 24)
    private String severity;

    @Column(nullable = false, length = 32)
    private String status;

    @Column(nullable = false, length = 220)
    private String title;

    @Column(name = "trigger_summary", nullable = false, columnDefinition = "TEXT")
    private String triggerSummary;

    @Column(name = "assigned_to_name", length = 160)
    private String assignedToName;

    @Column(name = "linked_exam_ref", length = 40)
    private String linkedExamRef;

    public String getReference() { return reference; }
    public UUID getInstitutionId() { return institutionId; }
    public String getInstitutionName() { return institutionName; }
    public String getSourceReturnRef() { return sourceReturnRef; }
    public String getIndicatorCode() { return indicatorCode; }
    public String getSeverity() { return severity; }
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
    public String getTitle() { return title; }
    public String getTriggerSummary() { return triggerSummary; }
    public String getAssignedToName() { return assignedToName; }
    public void setAssignedToName(String assignedToName) { this.assignedToName = assignedToName; }
    public String getLinkedExamRef() { return linkedExamRef; }
    public void setLinkedExamRef(String linkedExamRef) { this.linkedExamRef = linkedExamRef; }
}
