package com.banking.backend.regulatory;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface RegulatoryFrameworkRepository extends JpaRepository<RegulatoryFrameworkEntity, UUID> {
    List<RegulatoryFrameworkEntity> findAllByOrderByCodeAsc();
    boolean existsByCodeIgnoreCase(String code);
}
