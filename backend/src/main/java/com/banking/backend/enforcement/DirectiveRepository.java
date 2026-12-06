package com.banking.backend.enforcement;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;
import java.util.UUID;

public interface DirectiveRepository extends JpaRepository<DirectiveEntity, UUID> {
    List<DirectiveEntity> findAllByOrderByReferenceDesc();
    List<DirectiveEntity> findAllByInstitutionIdAndStatusInOrderByReferenceDesc(UUID institutionId, Collection<String> statuses);
    long countByInstitutionIdAndStatusIn(UUID institutionId, Collection<String> statuses);
}
