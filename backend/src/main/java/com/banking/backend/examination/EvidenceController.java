package com.banking.backend.examination;

import com.banking.backend.admin.AuditService;
import com.banking.backend.auth.AuthenticatedActor;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/evidence")
public class EvidenceController {

    private final EvidenceItemRepository repository;
    private final AuditService auditService;

    public EvidenceController(EvidenceItemRepository repository, AuditService auditService) {
        this.repository = repository;
        this.auditService = auditService;
    }

    public record UploadEvidenceRequest(
            @NotNull UUID institutionId,
            UUID examinationId,
            UUID findingId,
            UUID capId,
            @NotBlank String title,
            @NotBlank String category,
            @NotBlank String confidentiality
    ) {}

    @GetMapping
    public List<EvidenceItemEntity> list(@AuthenticationPrincipal AuthenticatedActor actor) {
        if (actor.isInstitutionRole()) {
            return repository.findAllByOrderByUploadedAtDesc().stream()
                    .filter(e -> e.getInstitutionId().equals(actor.portalInstitutionId()))
                    .filter(e -> !"Restricted".equalsIgnoreCase(e.getConfidentiality()))
                    .toList();
        }
        return repository.findAllByOrderByUploadedAtDesc();
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public EvidenceItemEntity upload(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @Valid @RequestBody UploadEvidenceRequest req
    ) {
        EvidenceItemEntity e = new EvidenceItemEntity();
        e.setReference("EVD-2026-" + String.format("%03d", repository.count() + 1));
        e.setInstitutionId(actor.isInstitutionRole() ? actor.portalInstitutionId() : req.institutionId());
        e.setExaminationId(req.examinationId());
        e.setFindingId(req.findingId());
        e.setCapId(req.capId());
        e.setTitle(req.title().trim());
        e.setCategory(req.category().trim());
        e.setConfidentiality(req.confidentiality().trim());
        e.setReviewStatus("Pending Review");
        e.setUploadedBy(actor.fullName());

        EvidenceItemEntity saved = repository.save(e);
        auditService.record(actor, "EVIDENCE_UPLOADED", "Evidence", saved.getId().toString(),
                saved.getReference() + " (" + saved.getTitle() + ")");
        return saved;
    }
}
