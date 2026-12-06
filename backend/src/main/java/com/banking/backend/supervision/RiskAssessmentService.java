package com.banking.backend.supervision;

import com.banking.backend.common.reference.ReferenceGenerator;
import com.banking.backend.common.reference.ReferenceGenerator.Ref;
import com.banking.backend.common.security.Workflow;
import com.banking.backend.common.security.SupervisoryAction;
import com.banking.backend.admin.AuditService;
import com.banking.backend.auth.AuthenticatedActor;
import com.banking.backend.common.exception.BadRequestException;
import com.banking.backend.common.exception.ResourceNotFoundException;
import com.banking.backend.institution.InstitutionEntity;
import com.banking.backend.institution.InstitutionRepository;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import org.springframework.web.bind.annotation.RequestBody;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class RiskAssessmentService {

    private final ReferenceGenerator references;
    private final RiskAssessmentRepository repository;
    private final RiskMethodologyRepository methodologyRepository;

    private final InstitutionRepository institutionRepository;
    private final AuditService auditService;

    public RiskAssessmentService(
            RiskAssessmentRepository repository,
            RiskMethodologyRepository methodologyRepository,
            InstitutionRepository institutionRepository,
            AuditService auditService,
            ReferenceGenerator references
    ) {
        this.references = references;
        this.repository = repository;
        this.methodologyRepository = methodologyRepository;
        this.institutionRepository = institutionRepository;
        this.auditService = auditService;
    }

    public record CreateAssessmentRequest(
            @NotNull UUID institutionId,
            int year,
            @NotBlank String periodStart,
            @NotBlank String periodEnd,
            @NotNull UUID methodologyId,
            @NotBlank String dueDate,
            BigDecimal inherentScore,
            BigDecimal controlScore,
            String supervisoryJudgement,
            boolean submit
    ) {}

    public record DecisionRequest(String comment) {}

    @Transactional(readOnly = true)
    public List<RiskMethodologyEntity> methodologies(AuthenticatedActor actor) {
        actor.requireRegulator("view-methodologies");
        return methodologyRepository.findAllByStatusOrderByCodeAsc("Approved");
    }

    @Transactional(readOnly = true)
    public List<RiskAssessmentEntity> list(
            AuthenticatedActor actor,
            UUID institutionId,
            String status
    ) {
        actor.requireRegulator("view-risk-assessments");
        String st = status == null || status.isBlank() ? null : status.trim();
        if (institutionId != null && st != null) {
            return repository.findAllByInstitutionIdAndStatusIgnoreCaseOrderByReferenceDesc(institutionId, st);
        }
        if (institutionId != null) {
            return repository.findAllByInstitutionIdOrderByReferenceDesc(institutionId);
        }
        if (st != null) {
            return repository.findAllByStatusIgnoreCaseOrderByReferenceDesc(st);
        }
        return repository.findAllByOrderByReferenceDesc();
    }

    @Transactional(readOnly = true)
    public RiskAssessmentEntity getById(
            AuthenticatedActor actor,
            UUID id
    ) {
        actor.requireRegulator("view-risk-assessment");
        return repository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Risk assessment not found: " + id));
    }

    @Transactional
    public RiskAssessmentEntity create(
            AuthenticatedActor actor,
            CreateAssessmentRequest req
    ) {
        SupervisoryAction.SUBMIT_ASSESSMENT.require(actor);
        InstitutionEntity inst = institutionRepository.findById(req.institutionId())
                .orElseThrow(() -> new ResourceNotFoundException("Institution not found: " + req.institutionId()));
        RiskMethodologyEntity meth = methodologyRepository.findById(req.methodologyId())
                .orElseThrow(() -> new ResourceNotFoundException("Methodology not found: " + req.methodologyId()));
        if (!"Approved".equals(meth.getStatus())) {
            throw new BadRequestException("Only Approved methodologies can be used");
        }

        requireScore("inherentScore", req.inherentScore());
        requireScore("controlScore", req.controlScore());
        BigDecimal inherent = req.inherentScore() != null ? req.inherentScore() : BigDecimal.valueOf(3.0);
        BigDecimal control = req.controlScore() != null ? req.controlScore() : BigDecimal.valueOf(3.0);
        BigDecimal composite = inherent.multiply(BigDecimal.valueOf(0.65))
                .add(BigDecimal.valueOf(6).subtract(control).multiply(BigDecimal.valueOf(0.35)));

        String risk = composite.doubleValue() >= 4.2 ? "Critical"
                : composite.doubleValue() >= 3.2 ? "High"
                : composite.doubleValue() >= 2.2 ? "Medium" : "Low";
        String intensity = switch (risk) {
            case "Critical" -> "Intensive";
            case "High" -> "Enhanced";
            case "Medium" -> "Elevated";
            default -> "Standard";
        };

        RiskAssessmentEntity e = new RiskAssessmentEntity();
        e.setReference(references.next(Ref.RISK_ASSESSMENT, req.year()));
        e.setInstitutionId(inst.getId());
        e.setInstitutionName(inst.getTradingName());
        e.setAssessmentYear(req.year());
        e.setPeriodStart(LocalDate.parse(req.periodStart()));
        e.setPeriodEnd(LocalDate.parse(req.periodEnd()));
        e.setMethodologyId(meth.getId());
        e.setMethodologyName(meth.getName());
        e.setStatus(req.submit() ? "In Review" : "In Progress");
        e.setInherentScore(inherent);
        e.setControlScore(control);
        e.setCompositeScore(composite);
        e.setOverallRisk(risk);
        e.setSupervisoryIntensity(intensity);
        e.setAssessedByName(actor.fullName());
        e.setDueDate(LocalDate.parse(req.dueDate()));
        e.setSupervisoryJudgement(req.supervisoryJudgement());

        RiskAssessmentEntity saved = repository.save(e);
        auditService.record(actor, "RISK_ASSESSMENT_CREATED", "RiskAssessment", saved.getId().toString(),
                saved.getReference() + " (" + saved.getStatus() + ")");
        return saved;
    }

    private static void requireScore(String field, BigDecimal score) {
        if (score != null && (score.compareTo(BigDecimal.ONE) < 0 || score.compareTo(BigDecimal.valueOf(5)) > 0)) {
            throw new BadRequestException(field + " must be between 1 and 5");
        }
    }

    @Transactional
    public RiskAssessmentEntity submit(
            AuthenticatedActor actor,
            UUID id
    ) {
        SupervisoryAction.SUBMIT_ASSESSMENT.require(actor);
        RiskAssessmentEntity e = repository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Risk assessment not found: " + id));
        Workflow.requireStatus("Risk assessment", e.getReference(), e.getStatus(), "In Progress");
        e.setStatus("In Review");
        RiskAssessmentEntity saved = repository.save(e);
        auditService.record(actor, "RISK_ASSESSMENT_SUBMITTED", "RiskAssessment", saved.getId().toString(),
                saved.getReference() + " submitted for review");
        return saved;
    }

    @Transactional
    public RiskAssessmentEntity approve(
            AuthenticatedActor actor,
            UUID id,
            @RequestBody(required = false) DecisionRequest req
    ) {
        SupervisoryAction.APPROVE_ASSESSMENT.require(actor);
        RiskAssessmentEntity e = repository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Risk assessment not found: " + id));
        Workflow.requireStatus("Risk assessment", e.getReference(), e.getStatus(), "In Review");
        Workflow.requireDifferentActor(actor, e.getCreatedBy(), "approve-assessment");
        e.setStatus("Approved");
        e.setReviewerName(actor.fullName());
        RiskAssessmentEntity saved = repository.save(e);
        auditService.record(actor, "RISK_ASSESSMENT_APPROVED", "RiskAssessment", saved.getId().toString(),
                saved.getReference() + " approved" + (req != null && req.comment() != null ? ": " + req.comment() : ""));
        return saved;
    }

    @Transactional
    public RiskAssessmentEntity returnAssessment(
            AuthenticatedActor actor,
            UUID id,
            @RequestBody(required = false) DecisionRequest req
    ) {
        SupervisoryAction.APPROVE_ASSESSMENT.require(actor);
        RiskAssessmentEntity e = repository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Risk assessment not found: " + id));
        Workflow.requireStatus("Risk assessment", e.getReference(), e.getStatus(), "In Review");
        e.setStatus("In Progress");
        e.setReviewerName(actor.fullName());
        RiskAssessmentEntity saved = repository.save(e);
        auditService.record(actor, "RISK_ASSESSMENT_RETURNED", "RiskAssessment", saved.getId().toString(),
                saved.getReference() + " returned for rework");
        return saved;
    }
}
