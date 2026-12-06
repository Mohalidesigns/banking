package com.banking.backend.supervision;

import jakarta.persistence.Version;
import com.banking.backend.common.domain.AuditableEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;

import java.util.UUID;

@Entity
@Table(name = "supervisory_plans")
public class SupervisoryPlanEntity extends AuditableEntity {

    /** Optimistic lock; concurrent edits surface as 409 via GlobalExceptionHandler. */
    @Version
    @Column(name = "lock_version", nullable = false)
    private long lockVersion;

    @Column(nullable = false, unique = true, length = 40)
    private String reference;

    @Column(nullable = false, length = 200)
    private String name;

    @Column(name = "plan_year", nullable = false)
    private int planYear;

    @Column(nullable = false, length = 32)
    private String cycle;

    @Column(length = 16)
    private String quarter;

    @Column(name = "jurisdiction_id", nullable = false)
    private UUID jurisdictionId;

    @Column(name = "lead_name", nullable = false, length = 160)
    private String leadName;

    @Column(nullable = false, length = 32)
    private String status;

    @Column(name = "coverage_note", columnDefinition = "TEXT")
    private String coverageNote;

    @Column(name = "institution_ids_json", nullable = false, columnDefinition = "TEXT")
    private String institutionIdsJson = "[]";

    @Column(name = "activities_json", nullable = false, columnDefinition = "TEXT")
    private String activitiesJson = "[]";

    @Column(name = "approval_trail_json", nullable = false, columnDefinition = "TEXT")
    private String approvalTrailJson = "[]";

    public String getReference() { return reference; }
    public void setReference(String reference) { this.reference = reference; }
    public String getName() { return name; }
    public void setName(String name) { this.name = name; }
    public int getPlanYear() { return planYear; }
    public void setPlanYear(int planYear) { this.planYear = planYear; }
    public String getCycle() { return cycle; }
    public void setCycle(String cycle) { this.cycle = cycle; }
    public String getQuarter() { return quarter; }
    public void setQuarter(String quarter) { this.quarter = quarter; }
    public UUID getJurisdictionId() { return jurisdictionId; }
    public void setJurisdictionId(UUID jurisdictionId) { this.jurisdictionId = jurisdictionId; }
    public String getLeadName() { return leadName; }
    public void setLeadName(String leadName) { this.leadName = leadName; }
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
    public String getCoverageNote() { return coverageNote; }
    public void setCoverageNote(String coverageNote) { this.coverageNote = coverageNote; }
    public String getInstitutionIdsJson() { return institutionIdsJson; }
    public void setInstitutionIdsJson(String institutionIdsJson) { this.institutionIdsJson = institutionIdsJson; }
    public String getActivitiesJson() { return activitiesJson; }
    public void setActivitiesJson(String activitiesJson) { this.activitiesJson = activitiesJson; }
    public String getApprovalTrailJson() { return approvalTrailJson; }
    public void setApprovalTrailJson(String approvalTrailJson) { this.approvalTrailJson = approvalTrailJson; }
}
