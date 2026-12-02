package com.banking.backend.prudential;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface PrudentialIndicatorRepository extends JpaRepository<PrudentialIndicatorEntity, UUID> {
    List<PrudentialIndicatorEntity> findAllByOrderByCodeAsc();
    Optional<PrudentialIndicatorEntity> findByCodeIgnoreCase(String code);
}
