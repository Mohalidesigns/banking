package com.banking.backend.supervision;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface RiskAssessmentRepository extends JpaRepository<RiskAssessmentEntity, UUID> {
    List<RiskAssessmentEntity> findAllByOrderByReferenceDesc();
    List<RiskAssessmentEntity> findAllByInstitutionIdOrderByReferenceDesc(UUID institutionId);
    List<RiskAssessmentEntity> findAllByStatusIgnoreCaseOrderByReferenceDesc(String status);
    List<RiskAssessmentEntity> findAllByInstitutionIdAndStatusIgnoreCaseOrderByReferenceDesc(UUID institutionId, String status);
}
