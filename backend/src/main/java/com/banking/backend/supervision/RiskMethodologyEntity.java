package com.banking.backend.supervision;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "assessment_methodologies")
public class RiskMethodologyEntity {

    @Id
    private UUID id;

    @Column(nullable = false, unique = true, length = 40)
    private String code;

    @Column(nullable = false, length = 160)
    private String name;

    @Column(nullable = false, length = 24)
    private String version;

    @Column(nullable = false, length = 24)
    private String status;

    @Column(name = "scoring_note", nullable = false, columnDefinition = "TEXT")
    private String scoringNote;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    public UUID getId() { return id; }
    public String getCode() { return code; }
    public String getName() { return name; }
    public String getVersion() { return version; }
    public String getStatus() { return status; }
    public String getScoringNote() { return scoringNote; }
    public Instant getCreatedAt() { return createdAt; }
}
