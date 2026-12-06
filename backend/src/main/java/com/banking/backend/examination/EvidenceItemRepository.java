package com.banking.backend.examination;

import org.springframework.data.repository.query.Param;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface EvidenceItemRepository extends JpaRepository<EvidenceItemEntity, UUID> {
    List<EvidenceItemEntity> findAllByOrderByUploadedAtDesc();

    @Query("select e from EvidenceItemEntity e where e.institutionId = :institutionId"
            + " and (e.confidentiality is null or lower(e.confidentiality) <> 'restricted') order by e.uploadedAt desc")
    List<EvidenceItemEntity> findPortalVisible(@Param("institutionId") UUID institutionId);
}
