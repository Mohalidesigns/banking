package com.banking.backend.examination;

import com.banking.backend.auth.AuthenticatedActor;
import jakarta.validation.Valid;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;
import com.banking.backend.examination.RemediationService.EvidenceUpdateRequest;

@RestController
@RequestMapping("/api/v1/remediation")
public class RemediationController {

    private final RemediationService service;

    public RemediationController(RemediationService service) {
        this.service = service;
    }

    @GetMapping
    public List<CorrectiveActionEntity> list(@AuthenticationPrincipal AuthenticatedActor actor) {
        return service.list(actor);
    }

    @PostMapping("/{id}/evidence")
    public CorrectiveActionEntity submitEvidence(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @PathVariable UUID id,
            @Valid @RequestBody EvidenceUpdateRequest req
    ) {
        return service.submitEvidence(actor, id, req);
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
        return service.closeCap(actor, id);
    }
}
