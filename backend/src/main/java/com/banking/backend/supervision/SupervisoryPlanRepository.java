package com.banking.backend.supervision;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface SupervisoryPlanRepository extends JpaRepository<SupervisoryPlanEntity, UUID> {
    List<SupervisoryPlanEntity> findAllByOrderByPlanYearDescReferenceAsc();
}
