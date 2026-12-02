package com.banking.backend.portal;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface InstitutionDocumentRepository extends JpaRepository<InstitutionDocumentEntity, UUID> {
    List<InstitutionDocumentEntity> findAllByInstitutionIdOrderByCreatedAtDesc(UUID institutionId);
}
