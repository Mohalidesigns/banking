package com.banking.backend.admin;

import com.banking.backend.auth.AuthenticatedActor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.util.UUID;

@Service
public class AuditService {

    private final AuditEventRepository repository;

    public AuditService(AuditEventRepository repository) {
        this.repository = repository;
    }

    public void record(AuthenticatedActor actor, String action, String targetType, String targetId, String detail) {
        saveEvent(actor, action, targetType, targetId, "SUCCESS", detail);
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void recordDenied(AuthenticatedActor actor, String action, String targetType, String targetId, String detail) {
        saveEvent(actor, action, targetType, targetId, "DENIED", detail);
    }

    /** Authentication events (login, MFA, lockout) where there may be no authenticated actor yet. */
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void recordAuth(UUID userId, String name, String role, String action, String outcome, String detail) {
        AuditEventEntity event = new AuditEventEntity();
        event.setCorrelationId("CORR-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase());
        event.setActorId(userId == null ? "anonymous" : userId.toString());
        event.setActorName(name == null ? "unknown" : name);
        event.setActorRole(role == null ? "none" : role);
        event.setAction(action);
        event.setTargetType("Authentication");
        event.setTargetId(userId == null ? "-" : userId.toString());
        event.setOutcome(outcome);
        event.setDetail(detail);
        repository.save(event);
    }

    private void saveEvent(
            AuthenticatedActor actor,
            String action,
            String targetType,
            String targetId,
            String outcome,
            String detail
    ) {
        AuditEventEntity event = new AuditEventEntity();
        event.setCorrelationId("CORR-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase());
        event.setActorId(actor.userId().toString());
        event.setActorName(actor.fullName());
        event.setActorRole(actor.role().getKey());
        event.setAction(action);
        event.setTargetType(targetType);
        event.setTargetId(targetId);
        event.setOutcome(outcome);
        event.setDetail(detail);
        repository.save(event);
    }
}
