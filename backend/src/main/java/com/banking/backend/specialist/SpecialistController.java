package com.banking.backend.specialist;

import com.banking.backend.common.security.Workflow;
import com.banking.backend.common.security.SupervisoryAction;
import com.banking.backend.admin.AuditService;
import com.banking.backend.auth.AuthenticatedActor;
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
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/specialist")
public class SpecialistController {

    private final SpecialistAssessmentRepository repository;
    private final InstitutionRepository institutionRepository;
    private final AuditService auditService;

    public SpecialistController(
            SpecialistAssessmentRepository repository,
            InstitutionRepository institutionRepository,
            AuditService auditService
    ) {
        this.repository = repository;
        this.institutionRepository = institutionRepository;
        this.auditService = auditService;
    }

    public record CreateSpecialistAssessmentRequest(
            @NotBlank String domain,
            @NotNull UUID institutionId,
            @NotBlank String title,
            @NotBlank String riskRating,
            @NotBlank String checklistSummary
    ) {}

    public record ReportDraftRequest(@NotBlank String reportDraft) {}

    @GetMapping("/assessments")
    public List<SpecialistAssessmentEntity> list(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @RequestParam(required = false) String domain
    ) {
        actor.requireRegulator("view-specialist-assessments");
        if (domain != null && !domain.isBlank()) {
            return repository.findAllByDomainIgnoreCaseOrderByReferenceDesc(domain.trim());
        }
        return repository.findAllByOrderByReferenceDesc();
    }

    @GetMapping("/assessments/{id}")
    public SpecialistAssessmentEntity getById(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @PathVariable UUID id
    ) {
        actor.requireRegulator("view-specialist-assessment");
        return repository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Specialist assessment not found: " + id));
    }

    @PostMapping("/assessments")
    @ResponseStatus(HttpStatus.CREATED)
    public SpecialistAssessmentEntity create(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @Valid @RequestBody CreateSpecialistAssessmentRequest req
    ) {
        SupervisoryAction.MANAGE_SPECIALIST.require(actor);
        InstitutionEntity inst = institutionRepository.findById(req.institutionId())
                .orElseThrow(() -> new ResourceNotFoundException("Institution not found: " + req.institutionId()));

        SpecialistAssessmentEntity e = new SpecialistAssessmentEntity();
        e.setReference("SPC-2026-" + String.format("%03d", repository.count() + 10));
        e.setDomain(req.domain().trim().toUpperCase());
        e.setInstitutionId(inst.getId());
        e.setInstitutionName(inst.getTradingName());
        e.setTitle(req.title().trim());
        e.setStatus("Planned");
        e.setLeadSpecialistName(actor.fullName());
        e.setRiskRating(req.riskRating().trim());
        e.setChecklistSummary(req.checklistSummary().trim());

        SpecialistAssessmentEntity saved = repository.save(e);
        auditService.record(actor, "SPECIALIST_ASSESSMENT_CREATED", "SpecialistAssessment",
                saved.getId().toString(), saved.getReference() + " (" + saved.getDomain() + ")");
        return saved;
    }

    @PostMapping("/assessments/{id}/start")
    public SpecialistAssessmentEntity start(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @PathVariable UUID id
    ) {
        SupervisoryAction.MANAGE_SPECIALIST.require(actor);
        SpecialistAssessmentEntity e = repository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Specialist assessment not found: " + id));
        Workflow.requireStatus("Specialist assessment", e.getReference(), e.getStatus(), "Planned");
        e.setStatus("In Progress");
        SpecialistAssessmentEntity saved = repository.save(e);
        auditService.record(actor, "SPECIALIST_ASSESSMENT_STARTED", "SpecialistAssessment",
                saved.getId().toString(), saved.getReference());
        return saved;
    }

    @PostMapping("/assessments/{id}/submit-review")
    public SpecialistAssessmentEntity submitForReview(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @PathVariable UUID id,
            @Valid @RequestBody ReportDraftRequest req
    ) {
        SupervisoryAction.MANAGE_SPECIALIST.require(actor);
        SpecialistAssessmentEntity e = repository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Specialist assessment not found: " + id));
        Workflow.requireStatus("Specialist assessment", e.getReference(), e.getStatus(), "In Progress");
        e.setStatus("Under Review");
        e.setReportDraft(req.reportDraft().trim());
        SpecialistAssessmentEntity saved = repository.save(e);
        auditService.record(actor, "SPECIALIST_ASSESSMENT_SUBMITTED", "SpecialistAssessment",
                saved.getId().toString(), saved.getReference());
        return saved;
    }

    @PostMapping("/assessments/{id}/issue-report")
    public SpecialistAssessmentEntity issueReport(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @PathVariable UUID id
    ) {
        SupervisoryAction.APPROVE_SPECIALIST_REPORT.require(actor);
        SpecialistAssessmentEntity e = repository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Specialist assessment not found: " + id));
        Workflow.requireStatus("Specialist assessment", e.getReference(), e.getStatus(), "Under Review");
        Workflow.requireDifferentActor(actor, e.getCreatedBy(), "issue-specialist-report");
        e.setStatus("Report Issued");
        SpecialistAssessmentEntity saved = repository.save(e);
        auditService.record(actor, "SPECIALIST_REPORT_ISSUED", "SpecialistAssessment",
                saved.getId().toString(), saved.getReference());
        return saved;
    }

    @PostMapping("/assessments/{id}/complete")
    public SpecialistAssessmentEntity complete(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @PathVariable UUID id
    ) {
        SupervisoryAction.APPROVE_SPECIALIST_REPORT.require(actor);
        SpecialistAssessmentEntity e = repository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Specialist assessment not found: " + id));
        Workflow.requireStatus("Specialist assessment", e.getReference(), e.getStatus(), "Report Issued");
        e.setStatus("Completed");
        SpecialistAssessmentEntity saved = repository.save(e);
        auditService.record(actor, "SPECIALIST_ASSESSMENT_COMPLETED", "SpecialistAssessment",
                saved.getId().toString(), saved.getReference());
        return saved;
    }
}
