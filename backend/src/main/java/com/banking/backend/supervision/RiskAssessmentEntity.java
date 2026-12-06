package com.banking.backend.supervision;

import jakarta.persistence.Version;
import com.banking.backend.common.domain.AuditableEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.UUID;

@Entity
@Table(name = "risk_assessments")
public class RiskAssessmentEntity extends AuditableEntity {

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

    @Column(name = "assessment_year", nullable = false)
    private int assessmentYear;

    @Column(name = "period_start", nullable = false)
    private LocalDate periodStart;

    @Column(name = "period_end", nullable = false)
    private LocalDate periodEnd;

    @Column(name = "methodology_id", nullable = false)
    private UUID methodologyId;

    @Column(name = "methodology_name", nullable = false, length = 160)
    private String methodologyName;

    @Column(nullable = false, length = 32)
    private String status;

    @Column(name = "inherent_score", nullable = false, precision = 4, scale = 2)
    private BigDecimal inherentScore;

    @Column(name = "control_score", nullable = false, precision = 4, scale = 2)
    private BigDecimal controlScore;

    @Column(name = "composite_score", nullable = false, precision = 4, scale = 2)
    private BigDecimal compositeScore;

    @Column(name = "overall_risk", nullable = false, length = 24)
    private String overallRisk;

    @Column(name = "supervisory_intensity", nullable = false, length = 32)
    private String supervisoryIntensity;

    @Column(name = "assessed_by_name", nullable = false, length = 160)
    private String assessedByName;

    @Column(name = "reviewer_name", length = 160)
    private String reviewerName;

    @Column(name = "due_date", nullable = false)
    private LocalDate dueDate;

    @Column(name = "supervisory_judgement", columnDefinition = "TEXT")
    private String supervisoryJudgement;

    @Column(name = "category_scores_json", nullable = false, columnDefinition = "TEXT")
    private String categoryScoresJson = "[]";

    @Column(name = "approval_trail_json", nullable = false, columnDefinition = "TEXT")
    private String approvalTrailJson = "[]";

    public String getReference() { return reference; }
    public void setReference(String reference) { this.reference = reference; }
    public UUID getInstitutionId() { return institutionId; }
    public void setInstitutionId(UUID institutionId) { this.institutionId = institutionId; }
    public String getInstitutionName() { return institutionName; }
    public void setInstitutionName(String institutionName) { this.institutionName = institutionName; }
    public int getAssessmentYear() { return assessmentYear; }
    public void setAssessmentYear(int assessmentYear) { this.assessmentYear = assessmentYear; }
    public LocalDate getPeriodStart() { return periodStart; }
    public void setPeriodStart(LocalDate periodStart) { this.periodStart = periodStart; }
    public LocalDate getPeriodEnd() { return periodEnd; }
    public void setPeriodEnd(LocalDate periodEnd) { this.periodEnd = periodEnd; }
    public UUID getMethodologyId() { return methodologyId; }
    public void setMethodologyId(UUID methodologyId) { this.methodologyId = methodologyId; }
    public String getMethodologyName() { return methodologyName; }
    public void setMethodologyName(String methodologyName) { this.methodologyName = methodologyName; }
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
    public BigDecimal getInherentScore() { return inherentScore; }
    public void setInherentScore(BigDecimal inherentScore) { this.inherentScore = inherentScore; }
    public BigDecimal getControlScore() { return controlScore; }
    public void setControlScore(BigDecimal controlScore) { this.controlScore = controlScore; }
    public BigDecimal getCompositeScore() { return compositeScore; }
    public void setCompositeScore(BigDecimal compositeScore) { this.compositeScore = compositeScore; }
    public String getOverallRisk() { return overallRisk; }
    public void setOverallRisk(String overallRisk) { this.overallRisk = overallRisk; }
    public String getSupervisoryIntensity() { return supervisoryIntensity; }
    public void setSupervisoryIntensity(String supervisoryIntensity) { this.supervisoryIntensity = supervisoryIntensity; }
    public String getAssessedByName() { return assessedByName; }
    public void setAssessedByName(String assessedByName) { this.assessedByName = assessedByName; }
    public String getReviewerName() { return reviewerName; }
    public void setReviewerName(String reviewerName) { this.reviewerName = reviewerName; }
    public LocalDate getDueDate() { return dueDate; }
    public void setDueDate(LocalDate dueDate) { this.dueDate = dueDate; }
    public String getSupervisoryJudgement() { return supervisoryJudgement; }
    public void setSupervisoryJudgement(String supervisoryJudgement) { this.supervisoryJudgement = supervisoryJudgement; }
    public String getCategoryScoresJson() { return categoryScoresJson; }
    public void setCategoryScoresJson(String categoryScoresJson) { this.categoryScoresJson = categoryScoresJson; }
    public String getApprovalTrailJson() { return approvalTrailJson; }
    public void setApprovalTrailJson(String approvalTrailJson) { this.approvalTrailJson = approvalTrailJson; }
}
