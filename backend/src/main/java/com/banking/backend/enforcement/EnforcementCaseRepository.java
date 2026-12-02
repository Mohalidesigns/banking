package com.banking.backend.enforcement;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface EnforcementCaseRepository extends JpaRepository<EnforcementCaseEntity, UUID> {
    List<EnforcementCaseEntity> findAllByOrderByReferenceDesc();
}
