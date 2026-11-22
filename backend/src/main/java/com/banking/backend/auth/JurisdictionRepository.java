package com.banking.backend.auth;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface JurisdictionRepository extends JpaRepository<JurisdictionEntity, UUID> {
    List<JurisdictionEntity> findAllByActiveTrueOrderByCodeAsc();
}
