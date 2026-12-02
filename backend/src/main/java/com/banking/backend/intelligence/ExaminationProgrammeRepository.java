package com.banking.backend.intelligence;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface ExaminationProgrammeRepository extends JpaRepository<ExaminationProgrammeEntity, UUID> {
    List<ExaminationProgrammeEntity> findAllByOrderByCodeAsc();
}
