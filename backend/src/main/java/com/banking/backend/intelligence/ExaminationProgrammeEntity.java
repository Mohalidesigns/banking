package com.banking.backend.intelligence;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "examination_programmes")
public class ExaminationProgrammeEntity {

    @Id
    private UUID id;

    @Column(nullable = false, unique = true, length = 32)
    private String code;

    @Column(nullable = false, length = 200)
    private String title;

    @Column(name = "exam_type", nullable = false, length = 48)
    private String examType;

    @Column(nullable = false, length = 48)
    private String domain;

    @Column(nullable = false, length = 16)
    private String version;

    @Column(nullable = false, length = 32)
    private String status;

    @Column(name = "procedure_count", nullable = false)
    private int procedureCount;

    @Column(nullable = false, columnDefinition = "TEXT")
    private String description;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    public UUID getId() { return id; }
    public String getCode() { return code; }
    public String getTitle() { return title; }
    public String getExamType() { return examType; }
    public String getDomain() { return domain; }
    public String getVersion() { return version; }
    public String getStatus() { return status; }
    public int getProcedureCount() { return procedureCount; }
    public String getDescription() { return description; }
    public Instant getUpdatedAt() { return updatedAt; }
}
