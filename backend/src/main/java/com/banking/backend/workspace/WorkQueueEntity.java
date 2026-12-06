package com.banking.backend.workspace;

import jakarta.persistence.Version;
import com.banking.backend.common.domain.AuditableEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;

import java.time.LocalDate;
import java.util.UUID;

@Entity
@Table(name = "work_queue_items")
public class WorkQueueEntity extends AuditableEntity {

    /** Optimistic lock; concurrent edits surface as 409 via GlobalExceptionHandler. */
    @Version
    @Column(name = "lock_version", nullable = false)
    private long lockVersion;

    @Column(nullable = false, length = 220)
    private String title;

    @Column(name = "item_type", nullable = false, length = 64)
    private String itemType;

    @Column(nullable = false, length = 24)
    private String priority;

    @Column(nullable = false, length = 32)
    private String status;

    @Column(name = "due_date", nullable = false)
    private LocalDate dueDate;

    @Column(name = "institution_id")
    private UUID institutionId;

    @Column(name = "institution_name", length = 180)
    private String institutionName;

    @Column(name = "assignee_id")
    private UUID assigneeId;

    @Column(name = "assignee_name", length = 160)
    private String assigneeName;

    @Column(name = "reference_code", length = 64)
    private String referenceCode;

    @Column(name = "target_route", length = 200)
    private String targetRoute;

    @Column(columnDefinition = "TEXT")
    private String notes;

    public String getTitle() { return title; }
    public String getItemType() { return itemType; }
    public String getPriority() { return priority; }
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
    public LocalDate getDueDate() { return dueDate; }
    public UUID getInstitutionId() { return institutionId; }
    public String getInstitutionName() { return institutionName; }
    public UUID getAssigneeId() { return assigneeId; }
    public void setAssigneeId(UUID assigneeId) { this.assigneeId = assigneeId; }
    public String getAssigneeName() { return assigneeName; }
    public void setAssigneeName(String assigneeName) { this.assigneeName = assigneeName; }
    public String getReferenceCode() { return referenceCode; }
    public String getTargetRoute() { return targetRoute; }
    public String getNotes() { return notes; }
    public void setNotes(String notes) { this.notes = notes; }
}
