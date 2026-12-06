package com.banking.backend.surveillance;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface EarlyWarningAlertRepository extends JpaRepository<EarlyWarningAlertEntity, UUID> {
    List<EarlyWarningAlertEntity> findAllByOrderByReferenceDesc();
    long countByStatusNotIgnoreCase(String status);
}
