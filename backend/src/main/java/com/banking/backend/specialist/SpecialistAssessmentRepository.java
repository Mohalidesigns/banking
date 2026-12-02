package com.banking.backend.specialist;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface SpecialistAssessmentRepository extends JpaRepository<SpecialistAssessmentEntity, UUID> {
    List<SpecialistAssessmentEntity> findAllByOrderByReferenceDesc();
    List<SpecialistAssessmentEntity> findAllByDomainIgnoreCaseOrderByReferenceDesc(String domain);
}
