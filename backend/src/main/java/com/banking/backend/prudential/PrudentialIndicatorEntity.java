package com.banking.backend.prudential;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "prudential_indicators")
public class PrudentialIndicatorEntity {

    @Id
    private UUID id;

    @Column(nullable = false, unique = true, length = 24)
    private String code;

    @Column(nullable = false, length = 160)
    private String name;

    @Column(nullable = false, length = 16)
    private String unit;

    @Column(nullable = false, length = 32)
    private String frequency;

    @Column(nullable = false, length = 240)
    private String formula;

    @Column(name = "amber_threshold", nullable = false, precision = 8, scale = 2)
    private BigDecimal amberThreshold;

    @Column(name = "red_threshold", nullable = false, precision = 8, scale = 2)
    private BigDecimal redThreshold;

    @Column(name = "rule_version", nullable = false, length = 24)
    private String ruleVersion;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    public UUID getId() { return id; }
    public String getCode() { return code; }
    public String getName() { return name; }
    public String getUnit() { return unit; }
    public String getFrequency() { return frequency; }
    public String getFormula() { return formula; }
    public BigDecimal getAmberThreshold() { return amberThreshold; }
    public void setAmberThreshold(BigDecimal amberThreshold) { this.amberThreshold = amberThreshold; }
    public BigDecimal getRedThreshold() { return redThreshold; }
    public void setRedThreshold(BigDecimal redThreshold) { this.redThreshold = redThreshold; }
    public String getRuleVersion() { return ruleVersion; }
    public void setRuleVersion(String ruleVersion) { this.ruleVersion = ruleVersion; }
    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}
