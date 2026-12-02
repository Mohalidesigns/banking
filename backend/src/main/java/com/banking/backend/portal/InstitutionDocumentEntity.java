package com.banking.backend.portal;

import com.banking.backend.common.domain.AuditableEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;

import java.util.UUID;

@Entity
@Table(name = "institution_documents")
public class InstitutionDocumentEntity extends AuditableEntity {

    @Column(nullable = false, unique = true, length = 40)
    private String reference;

    @Column(name = "institution_id", nullable = false)
    private UUID institutionId;

    @Column(nullable = false, length = 220)
    private String title;

    @Column(nullable = false, length = 64)
    private String category;

    @Column(name = "handling_class", nullable = false, length = 32)
    private String handlingClass;

    @Column(name = "file_name", nullable = false, length = 200)
    private String fileName;

    @Column(name = "uploaded_by_name", nullable = false, length = 160)
    private String uploadedByName;

    @Column(name = "storage_path", length = 300)
    private String storagePath;

    public String getReference() { return reference; }
    public void setReference(String reference) { this.reference = reference; }
    public UUID getInstitutionId() { return institutionId; }
    public void setInstitutionId(UUID institutionId) { this.institutionId = institutionId; }
    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }
    public String getCategory() { return category; }
    public void setCategory(String category) { this.category = category; }
    public String getHandlingClass() { return handlingClass; }
    public void setHandlingClass(String handlingClass) { this.handlingClass = handlingClass; }
    public String getFileName() { return fileName; }
    public void setFileName(String fileName) { this.fileName = fileName; }
    public String getUploadedByName() { return uploadedByName; }
    public void setUploadedByName(String uploadedByName) { this.uploadedByName = uploadedByName; }
    public String getStoragePath() { return storagePath; }
    public void setStoragePath(String storagePath) { this.storagePath = storagePath; }
}
