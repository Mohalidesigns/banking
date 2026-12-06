package com.banking.backend.regulatory;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;
import java.util.UUID;

public interface CorrespondenceRepository extends JpaRepository<CorrespondenceEntity, UUID> {
    List<CorrespondenceEntity> findAllByOrderByReferenceDesc();
    List<CorrespondenceEntity> findAllByInstitutionIdAndStatusInOrderByReferenceDesc(UUID institutionId, Collection<String> statuses);
    long countByInstitutionIdAndStatusIn(UUID institutionId, Collection<String> statuses);
}
