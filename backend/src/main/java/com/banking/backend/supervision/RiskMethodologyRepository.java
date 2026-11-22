package com.banking.backend.supervision;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface RiskMethodologyRepository extends JpaRepository<RiskMethodologyEntity, UUID> {
    List<RiskMethodologyEntity> findAllByStatusOrderByCodeAsc(String status);
}
