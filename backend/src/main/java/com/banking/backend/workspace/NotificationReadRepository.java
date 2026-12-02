package com.banking.backend.workspace;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Set;
import java.util.UUID;

public interface NotificationReadRepository extends JpaRepository<NotificationReadEntity, NotificationReadId> {

    @Query("select r.id.notificationId from NotificationReadEntity r where r.id.userId = :userId")
    Set<UUID> findReadNotificationIdsByUserId(@Param("userId") UUID userId);
}
