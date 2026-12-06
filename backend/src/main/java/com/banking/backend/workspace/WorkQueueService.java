package com.banking.backend.workspace;

import com.banking.backend.common.security.Workflow;
import com.banking.backend.common.security.SupervisoryAction;
import com.banking.backend.admin.AuditService;
import com.banking.backend.auth.AuthenticatedActor;
import com.banking.backend.common.exception.ResourceNotFoundException;
import jakarta.validation.constraints.NotBlank;

import java.util.List;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class WorkQueueService {

    private final WorkQueueRepository repository;
    private final AuditService auditService;

    public WorkQueueService(WorkQueueRepository repository, AuditService auditService) {
        this.repository = repository;
        this.auditService = auditService;
    }

    public record StatusUpdateRequest(@NotBlank String status, String note) {}

    @Transactional(readOnly = true)
    public List<WorkQueueEntity> list(AuthenticatedActor actor) {
        actor.requireRegulator("view-work-queue");
        return repository.findAllByOrderByDueDateAsc();
    }

    @Transactional
    public WorkQueueEntity updateStatus(
            AuthenticatedActor actor,
            UUID id,
            StatusUpdateRequest req
    ) {
        SupervisoryAction.MANAGE_WORK_QUEUE.require(actor);
        WorkQueueEntity item = repository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Work item not found: " + id));
        item.setStatus(Workflow.requireOneOf("status", req.status(),
                "Pending", "In Progress", "Completed", "Blocked", "Cancelled"));
        if (req.note() != null && !req.note().isBlank()) {
            item.setNotes(req.note().trim());
        }
        WorkQueueEntity saved = repository.save(item);
        auditService.record(actor, "WORK_ITEM_STATUS_UPDATED", "WorkQueueItem", saved.getId().toString(),
                saved.getReferenceCode() + " -> " + saved.getStatus());
        return saved;
    }
}
