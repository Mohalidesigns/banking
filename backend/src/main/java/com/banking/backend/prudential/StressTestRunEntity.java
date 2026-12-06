package com.banking.backend.prudential;

import jakarta.persistence.Version;
import com.banking.backend.common.domain.AuditableEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;

import java.math.BigDecimal;
import java.util.UUID;

@Entity
@Table(name = "stress_test_runs")
public class StressTestRunEntity extends AuditableEntity {

    /** Optimistic lock; concurrent edits surface as 409 via GlobalExceptionHandler. */
    @Version
    @Column(name = "lock_version", nullable = false)
    private long lockVersion;

    @Column(nullable = false, unique = true, length = 40)
    private String reference;

    @Column(name = "scenario_name", nullable = false, length = 180)
    private String scenarioName;

    @Column(name = "institution_id", nullable = false)
    private UUID institutionId;

    @Column(name = "institution_name", nullable = false, length = 180)
    private String institutionName;

    @Column(nullable = false, length = 32)
    private String status;

    @Column(name = "baseline_car", nullable = false, precision = 6, scale = 2)
    private BigDecimal baselineCar;

    @Column(name = "stressed_car", nullable = false, precision = 6, scale = 2)
    private BigDecimal stressedCar;

    @Column(name = "baseline_lcr", nullable = false, precision = 6, scale = 2)
    private BigDecimal baselineLcr;

    @Column(name = "stressed_lcr", nullable = false, precision = 6, scale = 2)
    private BigDecimal stressedLcr;

    @Column(name = "run_by_name", nullable = false, length = 160)
    private String runByName;

    @Column(name = "reviewed_by_name", length = 160)
    private String reviewedByName;

    public String getReference() { return reference; }
    public void setReference(String reference) { this.reference = reference; }
    public String getScenarioName() { return scenarioName; }
    public void setScenarioName(String scenarioName) { this.scenarioName = scenarioName; }
    public UUID getInstitutionId() { return institutionId; }
    public void setInstitutionId(UUID institutionId) { this.institutionId = institutionId; }
    public String getInstitutionName() { return institutionName; }
    public void setInstitutionName(String institutionName) { this.institutionName = institutionName; }
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
    public BigDecimal getBaselineCar() { return baselineCar; }
    public void setBaselineCar(BigDecimal baselineCar) { this.baselineCar = baselineCar; }
    public BigDecimal getStressedCar() { return stressedCar; }
    public void setStressedCar(BigDecimal stressedCar) { this.stressedCar = stressedCar; }
    public BigDecimal getBaselineLcr() { return baselineLcr; }
    public void setBaselineLcr(BigDecimal baselineLcr) { this.baselineLcr = baselineLcr; }
    public BigDecimal getStressedLcr() { return stressedLcr; }
    public void setStressedLcr(BigDecimal stressedLcr) { this.stressedLcr = stressedLcr; }
    public String getRunByName() { return runByName; }
    public void setRunByName(String runByName) { this.runByName = runByName; }
    public String getReviewedByName() { return reviewedByName; }
    public void setReviewedByName(String reviewedByName) { this.reviewedByName = reviewedByName; }
}
