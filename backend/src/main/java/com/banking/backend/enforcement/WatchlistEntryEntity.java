package com.banking.backend.enforcement;

import com.banking.backend.common.domain.AuditableEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;

import java.time.LocalDate;
import java.util.UUID;

@Entity
@Table(name = "watchlist_entries")
public class WatchlistEntryEntity extends AuditableEntity {

    @Column(name = "institution_id", nullable = false)
    private UUID institutionId;

    @Column(name = "institution_name", nullable = false, length = 180)
    private String institutionName;

    @Column(nullable = false, columnDefinition = "TEXT")
    private String reason;

    @Column(nullable = false, length = 64)
    private String tier;

    @Column(name = "added_by_name", nullable = false, length = 160)
    private String addedByName;

    @Column(nullable = false)
    private boolean active;

    @Column(name = "review_date", nullable = false)
    private LocalDate reviewDate;

    public UUID getInstitutionId() { return institutionId; }
    public void setInstitutionId(UUID institutionId) { this.institutionId = institutionId; }
    public String getInstitutionName() { return institutionName; }
    public void setInstitutionName(String institutionName) { this.institutionName = institutionName; }
    public String getReason() { return reason; }
    public void setReason(String reason) { this.reason = reason; }
    public String getTier() { return tier; }
    public void setTier(String tier) { this.tier = tier; }
    public String getAddedByName() { return addedByName; }
    public void setAddedByName(String addedByName) { this.addedByName = addedByName; }
    public boolean isActive() { return active; }
    public void setActive(boolean active) { this.active = active; }
    public LocalDate getReviewDate() { return reviewDate; }
    public void setReviewDate(LocalDate reviewDate) { this.reviewDate = reviewDate; }
}
