package com.banking.backend.examination;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface SupervisoryFindingRepository extends JpaRepository<SupervisoryFindingEntity, UUID> {
    List<SupervisoryFindingEntity> findAllByOrderByReferenceDesc();
}
