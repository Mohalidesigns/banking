package com.banking.backend.portal;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface PortalMessageRepository extends JpaRepository<PortalMessageEntity, UUID> {
    List<PortalMessageEntity> findAllByInstitutionIdOrderByCreatedAtDesc(UUID institutionId);
    long countByInstitutionIdAndReadFalse(UUID institutionId);
}
