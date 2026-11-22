package com.banking.backend.examination;

import com.banking.backend.admin.AuditService;
import com.banking.backend.auth.AuthenticatedActor;
import com.banking.backend.auth.RoleKey;
import com.banking.backend.common.exception.ForbiddenActionException;
import com.banking.backend.common.exception.ResourceNotFoundException;
import com.banking.backend.institution.InstitutionEntity;
import com.banking.backend.institution.InstitutionRepository;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;
import java.util.List;
import java.util.Set;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/findings")
public class FindingController {

    private static final Set<RoleKey> APPROVAL_TIERS = Set.of(
            RoleKey.DIRECTOR_OF_SUPERVISION,
            RoleKey.DEPUTY_DIRECTOR,
            RoleKey.ASSISTANT_DIRECTOR,
            RoleKey.SUPERVISORY_TEAM_LEAD
    );

    private final SupervisoryFindingRepository repository;
    private final ExaminationRepository examinationRepository;
    private final InstitutionRepository institutionRepository;
    private final AuditService auditService;

    public FindingController(
            SupervisoryFindingRepository repository,
            ExaminationRepository examinationRepository,
            InstitutionRepository institutionRepository,
            AuditService auditService
    ) {
        this.repository = repository;
        this.examinationRepository = examinationRepository;
        this.institutionRepository = institutionRepository;
        this.auditService = auditService;
    }

    public record RaiseFindingRequest(
            UUID examinationId,
            @NotNull UUID institutionId,
            @NotBlank String title,
            @NotBlank String institutionFacingSummary,
            String fiveCsJson,
            @NotBlank String severity,
            @NotBlank String domain,
            @NotBlank String dueDate
    ) {}

    @GetMapping
    public List<SupervisoryFindingEntity> list(@AuthenticationPrincipal AuthenticatedActor actor) {
        actor.requireRegulator("view-findings");
        return repository.findAllByOrderByReferenceDesc();
    }

    @GetMapping("/{id}")
    public SupervisoryFindingEntity getById(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @PathVariable UUID id
    ) {
        actor.requireRegulator("view-finding");
        return repository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Finding not found: " + id));
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public SupervisoryFindingEntity raiseFinding(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @Valid @RequestBody RaiseFindingRequest req
    ) {
        actor.requireRegulator("raise-finding");
        InstitutionEntity inst = institutionRepository.findById(req.institutionId())
                .orElseThrow(() -> new ResourceNotFoundException("Institution not found: " + req.institutionId()));

        String examRef = null;
        if (req.examinationId() != null) {
            examRef = examinationRepository.findById(req.examinationId())
                    .map(ExaminationEntity::getReference)
                    .orElse(null);
        }

        SupervisoryFindingEntity f = new SupervisoryFindingEntity();
        f.setReference("FND-2026-" + (200 + repository.count() + 1));
        f.setExaminationId(req.examinationId());
        f.setExaminationRef(examRef);
        f.setInstitutionId(inst.getId());
        f.setInstitutionName(inst.getTradingName());
        f.setTitle(req.title().trim());
        f.setInstitutionFacingSummary(req.institutionFacingSummary().trim());
        f.setFiveCsJson(req.fiveCsJson() != null ? req.fiveCsJson() : "{}");
        f.setSeverity(req.severity().trim());
        f.setDomain(req.domain().trim());
        f.setStatus("Under Review");
        f.setRaisedByName(actor.fullName());
        f.setDueDate(LocalDate.parse(req.dueDate()));

        SupervisoryFindingEntity saved = repository.save(f);
        auditService.record(actor, "FINDING_RAISED", "Finding", saved.getId().toString(),
                saved.getReference() + " (" + saved.getSeverity() + ")");
        return saved;
    }

    @PostMapping("/{id}/approve")
    public SupervisoryFindingEntity approveFinding(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @PathVariable UUID id
    ) {
        actor.requireRegulator("approve-finding");
        if (!APPROVAL_TIERS.contains(actor.role())) {
            throw new ForbiddenActionException("approve-finding", actor.role().getKey(),
                    "Role " + actor.role().getKey() + " cannot approve findings");
        }
        SupervisoryFindingEntity f = repository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Finding not found: " + id));
        f.setStatus("Confirmed");
        SupervisoryFindingEntity saved = repository.save(f);
        auditService.record(actor, "FINDING_APPROVED", "Finding", saved.getId().toString(),
                saved.getReference() + " confirmed");
        return saved;
    }
}
