package com.banking.backend.examination;

import com.banking.backend.common.exception.ConflictException;
import com.banking.backend.common.security.SupervisoryAction;
import com.banking.backend.admin.AuditService;
import com.banking.backend.auth.AuthenticatedActor;
import com.banking.backend.auth.RoleKey;
import com.banking.backend.common.exception.ForbiddenActionException;
import com.banking.backend.common.exception.ResourceNotFoundException;
import jakarta.validation.constraints.NotBlank;

import java.time.Instant;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class RemediationService {

    private static final Set<RoleKey> CAP_CLOSURE_ROLES = Set.of(
            RoleKey.DIRECTOR_OF_SUPERVISION,
            RoleKey.DEPUTY_DIRECTOR,
            RoleKey.ASSISTANT_DIRECTOR,
            RoleKey.SUPERVISORY_TEAM_LEAD
    );

    private final CorrectiveActionRepository repository;
    private final AuditService auditService;

    public RemediationService(CorrectiveActionRepository repository, AuditService auditService) {
        this.repository = repository;
        this.auditService = auditService;
    }

    public record EvidenceUpdateRequest(@NotBlank String note, Integer progressPct) {}

    @Transactional(readOnly = true)
    public List<CorrectiveActionEntity> list(AuthenticatedActor actor) {
        if (actor.isInstitutionRole()) {
            return repository.findAllByInstitutionIdOrderByDueDateAsc(actor.portalInstitutionId());
        }
        return repository.findAllByOrderByDueDateAsc();
    }

    @Transactional
    public CorrectiveActionEntity submitEvidence(
            AuthenticatedActor actor,
            UUID id,
            EvidenceUpdateRequest req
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
    @Transactional
    public CorrectiveActionEntity closeCap(
            AuthenticatedActor actor,
            UUID id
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
