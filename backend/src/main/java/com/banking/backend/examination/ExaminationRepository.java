package com.banking.backend.examination;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface ExaminationRepository extends JpaRepository<ExaminationEntity, UUID> {
    List<ExaminationEntity> findAllByOrderByPlannedStartDesc();
}
