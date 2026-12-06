package com.banking.backend.examination;

import jakarta.persistence.Version;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "evidence_items")
public class EvidenceItemEntity {

    /** Optimistic lock; concurrent edits surface as 409 via GlobalExceptionHandler. */
    @Version
    @Column(name = "lock_version", nullable = false)
    private long lockVersion;

    @Id
    private UUID id;

    @Column(nullable = false, unique = true, length = 40)
    private String reference;

    @Column(name = "institution_id", nullable = false)
    private UUID institutionId;

    @Column(name = "examination_id")
    private UUID examinationId;

    @Column(name = "finding_id")
    private UUID findingId;

    @Column(name = "cap_id")
    private UUID capId;

    @Column(nullable = false, length = 220)
    private String title;

    @Column(nullable = false, length = 64)
    private String category;

    @Column(nullable = false, length = 32)
    private String confidentiality;

    @Column(name = "review_status", nullable = false, length = 32)
    private String reviewStatus;

    @Column(name = "uploaded_by", nullable = false, length = 160)
    private String uploadedBy;

    @Column(name = "uploaded_at", nullable = false)
    private Instant uploadedAt;

    @Column(name = "storage_path", length = 300)
    private String storagePath;

    @PrePersist
    protected void onCreate() {
        if (id == null) id = UUID.randomUUID();
        if (uploadedAt == null) uploadedAt = Instant.now();
    }

    public UUID getId() { return id; }
    public String getReference() { return reference; }
    public void setReference(String reference) { this.reference = reference; }
    public UUID getInstitutionId() { return institutionId; }
    public void setInstitutionId(UUID institutionId) { this.institutionId = institutionId; }
    public UUID getExaminationId() { return examinationId; }
    public void setExaminationId(UUID examinationId) { this.examinationId = examinationId; }
    public UUID getFindingId() { return findingId; }
    public void setFindingId(UUID findingId) { this.findingId = findingId; }
    public UUID getCapId() { return capId; }
    public void setCapId(UUID capId) { this.capId = capId; }
    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }
    public String getCategory() { return category; }
    public void setCategory(String category) { this.category = category; }
    public String getConfidentiality() { return confidentiality; }
    public void setConfidentiality(String confidentiality) { this.confidentiality = confidentiality; }
    public String getReviewStatus() { return reviewStatus; }
    public void setReviewStatus(String reviewStatus) { this.reviewStatus = reviewStatus; }
    public String getUploadedBy() { return uploadedBy; }
    public void setUploadedBy(String uploadedBy) { this.uploadedBy = uploadedBy; }
    public Instant getUploadedAt() { return uploadedAt; }
    public String getStoragePath() { return storagePath; }
    public void setStoragePath(String storagePath) { this.storagePath = storagePath; }
}
