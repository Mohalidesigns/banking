package com.banking.backend.specialist;

import com.banking.backend.common.reference.ReferenceGenerator;
import com.banking.backend.common.reference.ReferenceGenerator.Ref;
import com.banking.backend.common.security.Workflow;
import com.banking.backend.common.security.SupervisoryAction;
import com.banking.backend.admin.AuditService;
import com.banking.backend.auth.AuthenticatedActor;
import com.banking.backend.common.exception.ResourceNotFoundException;
import com.banking.backend.institution.InstitutionEntity;
import com.banking.backend.institution.InstitutionRepository;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

import java.util.List;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class SpecialistService {

    private final ReferenceGenerator references;
    private final SpecialistAssessmentRepository repository;
    private final InstitutionRepository institutionRepository;

    private final AuditService auditService;

    public SpecialistService(
            SpecialistAssessmentRepository repository,
            InstitutionRepository institutionRepository,
            AuditService auditService,
            ReferenceGenerator references
    ) {
        this.references = references;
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

    @Transactional(readOnly = true)
    public List<SpecialistAssessmentEntity> list(
            AuthenticatedActor actor,
            String domain
    ) {
        actor.requireRegulator("view-specialist-assessments");
        if (domain != null && !domain.isBlank()) {
            return repository.findAllByDomainIgnoreCaseOrderByReferenceDesc(domain.trim());
        }
        return repository.findAllByOrderByReferenceDesc();
    }

    @Transactional(readOnly = true)
    public SpecialistAssessmentEntity getById(
            AuthenticatedActor actor,
            UUID id
    ) {
        actor.requireRegulator("view-specialist-assessment");
        return repository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Specialist assessment not found: " + id));
    }

    @Transactional
    public SpecialistAssessmentEntity create(
            AuthenticatedActor actor,
            CreateSpecialistAssessmentRequest req
    ) {
        SupervisoryAction.MANAGE_SPECIALIST.require(actor);
        InstitutionEntity inst = institutionRepository.findById(req.institutionId())
                .orElseThrow(() -> new ResourceNotFoundException("Institution not found: " + req.institutionId()));

        SpecialistAssessmentEntity e = new SpecialistAssessmentEntity();
        e.setReference(references.next(Ref.SPECIALIST));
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

    @Transactional
    public SpecialistAssessmentEntity start(
            AuthenticatedActor actor,
            UUID id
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

    @Transactional
    public SpecialistAssessmentEntity submitForReview(
            AuthenticatedActor actor,
            UUID id,
            ReportDraftRequest req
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

    @Transactional
    public SpecialistAssessmentEntity issueReport(
            AuthenticatedActor actor,
            UUID id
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

    @Transactional
    public SpecialistAssessmentEntity complete(
            AuthenticatedActor actor,
            UUID id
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
