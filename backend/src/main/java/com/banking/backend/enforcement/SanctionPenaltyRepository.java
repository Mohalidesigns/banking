package com.banking.backend.enforcement;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface SanctionPenaltyRepository extends JpaRepository<SanctionPenaltyEntity, UUID> {
    List<SanctionPenaltyEntity> findAllByOrderByReferenceDesc();
}
