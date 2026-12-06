package com.banking.backend.surveillance;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface ReturnSubmissionRepository extends JpaRepository<ReturnSubmissionEntity, UUID> {
    List<ReturnSubmissionEntity> findAllByOrderByDueDateAsc();
    List<ReturnSubmissionEntity> findAllByInstitutionIdOrderByDueDateAsc(UUID institutionId);
    long countByInstitutionIdAndStatusNotIgnoreCase(UUID institutionId, String status);
}
