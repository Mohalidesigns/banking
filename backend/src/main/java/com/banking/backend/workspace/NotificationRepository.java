package com.banking.backend.workspace;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.UUID;

public interface NotificationRepository extends JpaRepository<NotificationEntity, UUID> {

    @Query("""
            select n from NotificationEntity n
            where (n.audience = 'USER' and n.recipientUserId = :userId)
               or (n.audience = 'REGULATOR' and (n.recipientUserId is null or n.recipientUserId = :userId))
            order by n.createdAt desc
            """)
    List<NotificationEntity> findVisibleForRegulator(@Param("userId") UUID userId);

    @Query("""
            select n from NotificationEntity n
            where (n.audience = 'USER' and n.recipientUserId = :userId)
               or (n.audience = 'INSTITUTION' and n.institutionId = :institutionId
                   and (n.recipientUserId is null or n.recipientUserId = :userId))
            order by n.createdAt desc
            """)
    List<NotificationEntity> findVisibleForInstitution(
            @Param("userId") UUID userId,
            @Param("institutionId") UUID institutionId
    );
}
