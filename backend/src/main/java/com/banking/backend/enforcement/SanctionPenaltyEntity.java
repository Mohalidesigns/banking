package com.banking.backend.enforcement;

import jakarta.persistence.Version;
import com.banking.backend.common.domain.AuditableEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "sanction_penalties")
public class SanctionPenaltyEntity extends AuditableEntity {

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

    @Column(nullable = false, length = 64)
    private String category;

    @Column(nullable = false, length = 220)
    private String title;

    @Column(name = "amount_ngn", nullable = false, precision = 16, scale = 2)
    private BigDecimal amountNgn;

    @Column(nullable = false, length = 32)
    private String status;

    @Column(nullable = false, columnDefinition = "TEXT")
    private String rationale;

    @Column(name = "imposed_at")
    private Instant imposedAt;

    @Column(name = "imposed_by_name", length = 160)
    private String imposedByName;

    @Column(name = "appeal_note", columnDefinition = "TEXT")
    private String appealNote;

    @Column(name = "lifted_at")
    private Instant liftedAt;

    public String getReference() { return reference; }
    public void setReference(String reference) { this.reference = reference; }
    public UUID getInstitutionId() { return institutionId; }
    public void setInstitutionId(UUID institutionId) { this.institutionId = institutionId; }
    public String getInstitutionName() { return institutionName; }
    public void setInstitutionName(String institutionName) { this.institutionName = institutionName; }
    public String getCategory() { return category; }
    public void setCategory(String category) { this.category = category; }
    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }
    public BigDecimal getAmountNgn() { return amountNgn; }
    public void setAmountNgn(BigDecimal amountNgn) { this.amountNgn = amountNgn; }
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
    public String getRationale() { return rationale; }
    public void setRationale(String rationale) { this.rationale = rationale; }
    public Instant getImposedAt() { return imposedAt; }
    public void setImposedAt(Instant imposedAt) { this.imposedAt = imposedAt; }
    public String getImposedByName() { return imposedByName; }
    public void setImposedByName(String imposedByName) { this.imposedByName = imposedByName; }
    public String getAppealNote() { return appealNote; }
    public void setAppealNote(String appealNote) { this.appealNote = appealNote; }
    public Instant getLiftedAt() { return liftedAt; }
    public void setLiftedAt(Instant liftedAt) { this.liftedAt = liftedAt; }
}
