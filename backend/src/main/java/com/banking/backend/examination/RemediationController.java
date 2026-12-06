package com.banking.backend.examination;

import com.banking.backend.common.exception.ConflictException;
import com.banking.backend.common.security.SupervisoryAction;
import com.banking.backend.admin.AuditService;
import com.banking.backend.auth.AuthenticatedActor;
import com.banking.backend.auth.RoleKey;
import com.banking.backend.common.exception.ForbiddenActionException;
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

import java.time.Instant;
import java.util.List;
import java.util.Set;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/remediation")
public class RemediationController {

    private static final Set<RoleKey> CAP_CLOSURE_ROLES = Set.of(
            RoleKey.DIRECTOR_OF_SUPERVISION,
            RoleKey.DEPUTY_DIRECTOR,
            RoleKey.ASSISTANT_DIRECTOR,
            RoleKey.SUPERVISORY_TEAM_LEAD
    );

    private final CorrectiveActionRepository repository;
    private final AuditService auditService;

    public RemediationController(CorrectiveActionRepository repository, AuditService auditService) {
        this.repository = repository;
        this.auditService = auditService;
    }

    public record EvidenceUpdateRequest(@NotBlank String note, Integer progressPct) {}

    @GetMapping
    public List<CorrectiveActionEntity> list(@AuthenticationPrincipal AuthenticatedActor actor) {
        if (actor.isInstitutionRole()) {
            return repository.findAllByInstitutionIdOrderByDueDateAsc(actor.portalInstitutionId());
        }
        return repository.findAllByOrderByDueDateAsc();
    }

    @PostMapping("/{id}/evidence")
    public CorrectiveActionEntity submitEvidence(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @PathVariable UUID id,
            @Valid @RequestBody EvidenceUpdateRequest req
    ) {
        CorrectiveActionEntity cap = repository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Corrective action not found: " + id));
        if (actor.isInstitutionRole()) {
            if (actor.role() == RoleKey.INSTITUTION_VIEWER
                    || !cap.getInstitutionId().equals(actor.portalInstitutionId())) {
                throw new ForbiddenActionException("submit-remediation-update", actor.role().getKey(),
                        "Not permitted to update this corrective action plan");
            }
        } else {
            SupervisoryAction.UPDATE_REMEDIATION.require(actor);
        }
        if ("Closed".equalsIgnoreCase(cap.getStatus())) {
            throw new ConflictException("Corrective action " + cap.getReference() + " is Closed and no longer accepts updates");
        }
        cap.setEvidenceNotes(req.note().trim());
        if (req.progressPct() != null) {
            cap.setProgressPct(Math.min(100, Math.max(0, req.progressPct())));
        }
        CorrectiveActionEntity saved = repository.save(cap);
        auditService.record(actor, "CAP_EVIDENCE_SUBMITTED", "CorrectiveAction", saved.getId().toString(),
                saved.getReference() + " progress=" + saved.getProgressPct() + "%");
        return saved;
    }

    /**
     * Spec §7.8 hard rule: ONLY regulator approval tiers can close a CAP.
     * Institution roles can NEVER close their own remediation actions.
     */
    @PostMapping("/{id}/close")
    public CorrectiveActionEntity closeCap(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @PathVariable UUID id
    ) {
        SupervisoryAction.CLOSE_REMEDIATION.require(actor);
        CorrectiveActionEntity cap = repository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Corrective action not found: " + id));
        if ("Closed".equalsIgnoreCase(cap.getStatus())) {
            throw new ConflictException("Corrective action " + cap.getReference() + " is already Closed");
        }
        if (cap.getEvidenceNotes() == null || cap.getEvidenceNotes().isBlank()) {
            throw new ConflictException("Corrective action " + cap.getReference()
                    + " cannot be closed before remediation evidence has been submitted");
        }
        cap.setStatus("Closed");
        cap.setProgressPct(100);
        cap.setClosedByName(actor.fullName());
        cap.setClosedAt(Instant.now());
        CorrectiveActionEntity saved = repository.save(cap);
        auditService.record(actor, "CAP_CLOSED", "CorrectiveAction", saved.getId().toString(),
                saved.getReference() + " closed by " + actor.fullName());
        return saved;
    }
}
