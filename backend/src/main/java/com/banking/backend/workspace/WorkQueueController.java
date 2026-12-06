package com.banking.backend.workspace;

import com.banking.backend.common.security.Workflow;
import com.banking.backend.common.security.SupervisoryAction;
import com.banking.backend.admin.AuditService;
import com.banking.backend.auth.AuthenticatedActor;
import com.banking.backend.common.exception.ResourceNotFoundException;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/work-queue")
public class WorkQueueController {

    private final WorkQueueRepository repository;
    private final AuditService auditService;

    public WorkQueueController(WorkQueueRepository repository, AuditService auditService) {
        this.repository = repository;
        this.auditService = auditService;
    }

    public record StatusUpdateRequest(@NotBlank String status, String note) {}

    @GetMapping
    public List<WorkQueueEntity> list(@AuthenticationPrincipal AuthenticatedActor actor) {
        actor.requireRegulator("view-work-queue");
        return repository.findAllByOrderByDueDateAsc();
    }

    @PostMapping("/{id}/status")
    public WorkQueueEntity updateStatus(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @PathVariable UUID id,
            @Valid @RequestBody StatusUpdateRequest req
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
