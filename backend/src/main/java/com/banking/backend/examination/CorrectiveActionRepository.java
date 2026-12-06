package com.banking.backend.examination;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface CorrectiveActionRepository extends JpaRepository<CorrectiveActionEntity, UUID> {
    List<CorrectiveActionEntity> findAllByOrderByDueDateAsc();
    List<CorrectiveActionEntity> findAllByInstitutionIdOrderByDueDateAsc(UUID institutionId);
    long countByInstitutionIdAndStatusNotIgnoreCase(UUID institutionId, String status);
}
