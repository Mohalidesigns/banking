package com.banking.backend.regulatory;

import com.banking.backend.common.security.Workflow;
import com.banking.backend.common.security.SupervisoryAction;
import com.banking.backend.admin.AuditService;
import com.banking.backend.auth.AuthenticatedActor;
import com.banking.backend.auth.RoleKey;
import com.banking.backend.common.exception.BadRequestException;
import com.banking.backend.common.exception.ConflictException;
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

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Set;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/regulatory")
public class RegulatoryController {

    private static final Set<String> PORTAL_VISIBLE_CORRESPONDENCE_STATUSES = Set.of(
            "Issued", "Acknowledged", "Responded", "Closed"
    );

    private final RegulatoryFrameworkRepository frameworkRepository;
    private final RegulatoryObligationRepository obligationRepository;
    private final CorrespondenceRepository correspondenceRepository;
    private final InstitutionRepository institutionRepository;
    private final AuditService auditService;

    public RegulatoryController(
            RegulatoryFrameworkRepository frameworkRepository,
            RegulatoryObligationRepository obligationRepository,
            CorrespondenceRepository correspondenceRepository,
            InstitutionRepository institutionRepository,
            AuditService auditService
    ) {
        this.frameworkRepository = frameworkRepository;
        this.obligationRepository = obligationRepository;
        this.correspondenceRepository = correspondenceRepository;
        this.institutionRepository = institutionRepository;
        this.auditService = auditService;
    }

    public record CreateFrameworkRequest(
            @NotBlank String code,
            @NotBlank String title,
            @NotBlank String category,
            @NotBlank String authority,
            @NotNull LocalDate effectiveDate,
            @NotBlank String summary
    ) {}

    public record UpdateObligationStatusRequest(@NotBlank String complianceStatus) {}

    public record CreateCorrespondenceRequest(
            @NotNull UUID institutionId,
            @NotBlank String kind,
            @NotBlank String subject,
            @NotBlank String body,
            String relatedRef,
            LocalDate dueDate
    ) {}

    public record RespondCorrespondenceRequest(@NotBlank String responseText) {}

    @GetMapping("/frameworks")
    public List<RegulatoryFrameworkEntity> listFrameworks(@AuthenticationPrincipal AuthenticatedActor actor) {
        actor.requireRegulator("view-regulatory-frameworks");
        return frameworkRepository.findAllByOrderByCodeAsc();
    }

    @PostMapping("/frameworks")
    @ResponseStatus(HttpStatus.CREATED)
    public RegulatoryFrameworkEntity createFramework(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @Valid @RequestBody CreateFrameworkRequest req
    ) {
        SupervisoryAction.MANAGE_FRAMEWORKS.require(actor);
        String code = req.code().trim().toUpperCase();
        boolean exists = frameworkRepository.existsByCodeIgnoreCase(code);
        if (exists) {
            throw new ConflictException("Framework code already exists: " + code);
        }
        RegulatoryFrameworkEntity fw = new RegulatoryFrameworkEntity();
        fw.setCode(code);
        fw.setTitle(req.title().trim());
        fw.setCategory(req.category().trim());
        fw.setAuthority(req.authority().trim());
        fw.setEffectiveDate(req.effectiveDate());
        fw.setStatus("Active");
        fw.setSummary(req.summary().trim());

        RegulatoryFrameworkEntity saved = frameworkRepository.save(fw);
        auditService.record(actor, "FRAMEWORK_CREATED", "RegulatoryFramework", saved.getId().toString(), saved.getCode());
        return saved;
    }

    @GetMapping("/obligations")
    public List<RegulatoryObligationEntity> listObligations(@AuthenticationPrincipal AuthenticatedActor actor) {
        actor.requireRegulator("view-regulatory-obligations");
        return obligationRepository.findAllByOrderByReferenceAsc();
    }

    @PostMapping("/obligations/{id}/status")
    public RegulatoryObligationEntity updateObligationStatus(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @PathVariable UUID id,
            @Valid @RequestBody UpdateObligationStatusRequest req
    ) {
        SupervisoryAction.MANAGE_OBLIGATIONS.require(actor);
        RegulatoryObligationEntity ob = obligationRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Obligation not found: " + id));
        ob.setComplianceStatus(req.complianceStatus().trim());
        RegulatoryObligationEntity saved = obligationRepository.save(ob);
        auditService.record(actor, "OBLIGATION_STATUS_UPDATED", "RegulatoryObligation", saved.getId().toString(),
                saved.getReference() + " -> " + saved.getComplianceStatus());
        return saved;
    }

    @GetMapping("/correspondence")
    public List<CorrespondenceEntity> listCorrespondence(@AuthenticationPrincipal AuthenticatedActor actor) {
        if (actor.isInstitutionRole()) {
            return correspondenceRepository.findAllByInstitutionIdAndStatusInOrderByReferenceDesc(
                    actor.portalInstitutionId(), PORTAL_VISIBLE_CORRESPONDENCE_STATUSES);
        }
        return correspondenceRepository.findAllByOrderByReferenceDesc();
    }

    @PostMapping("/correspondence")
    @ResponseStatus(HttpStatus.CREATED)
    public CorrespondenceEntity createCorrespondence(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @Valid @RequestBody CreateCorrespondenceRequest req
    ) {
        SupervisoryAction.MANAGE_CORRESPONDENCE.require(actor);
        InstitutionEntity inst = institutionRepository.findById(req.institutionId())
                .orElseThrow(() -> new ResourceNotFoundException("Institution not found: " + req.institutionId()));

        CorrespondenceEntity c = new CorrespondenceEntity();
        c.setReference("COR-2026-" + String.format("%03d", correspondenceRepository.count() + 20));
        c.setInstitutionId(inst.getId());
        c.setInstitutionName(inst.getTradingName());
        c.setDirection("Outbound");
        c.setKind(req.kind().trim());
        c.setSubject(req.subject().trim());
        c.setBody(req.body().trim());
        c.setStatus("Draft");
        c.setRelatedRef(req.relatedRef());
        c.setDueDate(req.dueDate());

        CorrespondenceEntity saved = correspondenceRepository.save(c);
        auditService.record(actor, "CORRESPONDENCE_CREATED", "Correspondence", saved.getId().toString(),
                saved.getReference());
        return saved;
    }

    @PostMapping("/correspondence/{id}/issue")
    public CorrespondenceEntity issueCorrespondence(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @PathVariable UUID id
    ) {
        SupervisoryAction.APPROVE_CORRESPONDENCE.require(actor);
        CorrespondenceEntity c = correspondenceRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Correspondence not found: " + id));
        Workflow.requireStatus("Correspondence", c.getReference(), c.getStatus(), "Draft");
        Workflow.requireDifferentActor(actor, c.getCreatedBy(), "issue-correspondence");
        c.setStatus("Issued");
        c.setIssuedByName(actor.fullName());
        CorrespondenceEntity saved = correspondenceRepository.save(c);
        auditService.record(actor, "CORRESPONDENCE_ISSUED", "Correspondence", saved.getId().toString(),
                saved.getReference());
        return saved;
    }

    @PostMapping("/correspondence/{id}/acknowledge")
    public CorrespondenceEntity acknowledgeCorrespondence(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @PathVariable UUID id
    ) {
        CorrespondenceEntity c = correspondenceRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Correspondence not found: " + id));
        if (!actor.isInstitutionRole() || actor.role() == RoleKey.INSTITUTION_VIEWER
                || !c.getInstitutionId().equals(actor.portalInstitutionId())) {
            throw new ForbiddenActionException("acknowledge-communication", actor.role().getKey(),
                    "Only the addressed institution can acknowledge this correspondence");
        }
        Workflow.requireStatus("Correspondence", c.getReference(), c.getStatus(), "Issued");
        c.setStatus("Acknowledged");
        c.setAcknowledgedAt(Instant.now());
        CorrespondenceEntity saved = correspondenceRepository.save(c);
        auditService.record(actor, "CORRESPONDENCE_ACKNOWLEDGED", "Correspondence", saved.getId().toString(),
                saved.getReference());
        return saved;
    }

    @PostMapping("/correspondence/{id}/respond")
    public CorrespondenceEntity respondCorrespondence(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @PathVariable UUID id,
            @Valid @RequestBody RespondCorrespondenceRequest req
    ) {
        CorrespondenceEntity c = correspondenceRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Correspondence not found: " + id));
        if (!actor.isInstitutionRole() || actor.role() == RoleKey.INSTITUTION_VIEWER
                || !c.getInstitutionId().equals(actor.portalInstitutionId())) {
            throw new ForbiddenActionException("respond-information-request", actor.role().getKey(),
                    "Only the addressed institution can respond to this correspondence");
        }
        Workflow.requireStatus("Correspondence", c.getReference(), c.getStatus(), "Issued", "Acknowledged");
        c.setStatus("Responded");
        c.setResponseText(req.responseText().trim());
        c.setRespondedAt(Instant.now());
        CorrespondenceEntity saved = correspondenceRepository.save(c);
        auditService.record(actor, "CORRESPONDENCE_RESPONDED", "Correspondence", saved.getId().toString(),
                saved.getReference());
        return saved;
    }
}
