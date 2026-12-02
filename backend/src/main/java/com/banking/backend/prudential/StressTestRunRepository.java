package com.banking.backend.prudential;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface StressTestRunRepository extends JpaRepository<StressTestRunEntity, UUID> {
    List<StressTestRunEntity> findAllByOrderByReferenceDesc();
}
