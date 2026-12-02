package com.banking.backend.workspace;

import jakarta.persistence.Column;
import jakarta.persistence.EmbeddedId;
import jakarta.persistence.Entity;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "notification_reads")
public class NotificationReadEntity {

    @EmbeddedId
    private NotificationReadId id;

    @Column(name = "read_at", nullable = false, updatable = false)
    private Instant readAt;

    protected NotificationReadEntity() {}

    public NotificationReadEntity(UUID notificationId, UUID userId) {
        this.id = new NotificationReadId(notificationId, userId);
        this.readAt = Instant.now();
    }

    @PrePersist
    protected void onCreate() {
        if (readAt == null) readAt = Instant.now();
    }

    public NotificationReadId getId() { return id; }
    public Instant getReadAt() { return readAt; }
}
