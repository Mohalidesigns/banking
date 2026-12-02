package com.banking.backend.workspace;

import com.banking.backend.auth.AuthenticatedActor;
import com.banking.backend.common.exception.ForbiddenActionException;
import com.banking.backend.common.exception.ResourceNotFoundException;
import com.banking.backend.workspace.dto.WorkspaceDtos.NotificationDto;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Set;
import java.util.UUID;

@Service
public class NotificationService {

    private final NotificationRepository notificationRepository;
    private final NotificationReadRepository readRepository;

    public NotificationService(
            NotificationRepository notificationRepository,
            NotificationReadRepository readRepository
    ) {
        this.notificationRepository = notificationRepository;
        this.readRepository = readRepository;
    }

    public List<NotificationDto> list(AuthenticatedActor actor) {
        List<NotificationEntity> visible = visibleEntitiesFor(actor);
        Set<UUID> readIds = readRepository.findReadNotificationIdsByUserId(actor.userId());
        return visible.stream()
                .map(n -> toDto(n, readIds.contains(n.getId())))
                .toList();
    }

    public long countUnread(AuthenticatedActor actor) {
        List<NotificationEntity> visible = visibleEntitiesFor(actor);
        Set<UUID> readIds = readRepository.findReadNotificationIdsByUserId(actor.userId());
        return visible.stream()
                .filter(n -> !readIds.contains(n.getId()))
                .count();
    }

    @Transactional
    public NotificationDto markRead(AuthenticatedActor actor, UUID id) {
        NotificationEntity n = notificationRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Notification not found: " + id));
        if (!isVisibleTo(n, actor)) {
            throw new ForbiddenActionException(
                    "read-notification",
                    actor.role().getKey(),
                    "Caller is not permitted to access notification " + id
            );
        }
        NotificationReadId readKey = new NotificationReadId(n.getId(), actor.userId());
        if (!readRepository.existsById(readKey)) {
            readRepository.save(new NotificationReadEntity(n.getId(), actor.userId()));
        }
        return toDto(n, true);
    }

    @Transactional
    public void markAllRead(AuthenticatedActor actor) {
        List<NotificationEntity> visible = visibleEntitiesFor(actor);
        Set<UUID> readIds = readRepository.findReadNotificationIdsByUserId(actor.userId());
        List<NotificationReadEntity> toSave = visible.stream()
                .filter(n -> !readIds.contains(n.getId()))
                .map(n -> new NotificationReadEntity(n.getId(), actor.userId()))
                .toList();
        if (!toSave.isEmpty()) {
            readRepository.saveAll(toSave);
        }
    }

    private List<NotificationEntity> visibleEntitiesFor(AuthenticatedActor actor) {
        if (actor.isInstitutionRole()) {
            if (actor.portalInstitutionId() == null) {
                return List.of();
            }
            return notificationRepository.findVisibleForInstitution(actor.userId(), actor.portalInstitutionId());
        }
        return notificationRepository.findVisibleForRegulator(actor.userId());
    }

    static boolean isVisibleTo(NotificationEntity n, AuthenticatedActor actor) {
        String audience = n.getAudience();
        if (NotificationEntity.AUDIENCE_USER.equals(audience)) {
            return actor.userId().equals(n.getRecipientUserId());
        }
        if (actor.isInstitutionRole()) {
            return NotificationEntity.AUDIENCE_INSTITUTION.equals(audience)
                    && actor.portalInstitutionId() != null
                    && actor.portalInstitutionId().equals(n.getInstitutionId())
                    && (n.getRecipientUserId() == null || actor.userId().equals(n.getRecipientUserId()));
        }
        return NotificationEntity.AUDIENCE_REGULATOR.equals(audience)
                && (n.getRecipientUserId() == null || actor.userId().equals(n.getRecipientUserId()));
    }

    private static NotificationDto toDto(NotificationEntity n, boolean read) {
        return new NotificationDto(
                n.getId(),
                n.getCategory(),
                n.getSeverity(),
                n.getTitle(),
                n.getBody(),
                n.getRecordRef(),
                n.getTargetRoute(),
                read,
                n.getCreatedAt()
        );
    }
}
