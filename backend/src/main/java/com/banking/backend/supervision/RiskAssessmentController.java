package com.banking.backend.supervision;

import com.banking.backend.common.security.Workflow;
import com.banking.backend.common.security.SupervisoryAction;
import com.banking.backend.admin.AuditService;
import com.banking.backend.auth.AuthenticatedActor;
import com.banking.backend.auth.RoleKey;
import com.banking.backend.common.exception.BadRequestException;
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
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Set;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/risk-assessments")
public class RiskAssessmentController {


    private final RiskAssessmentRepository repository;
    private final RiskMethodologyRepository methodologyRepository;
    private final InstitutionRepository institutionRepository;
    private final AuditService auditService;

    public RiskAssessmentController(
            RiskAssessmentRepository repository,
            RiskMethodologyRepository methodologyRepository,
            InstitutionRepository institutionRepository,
            AuditService auditService
    ) {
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

    @GetMapping("/methodologies")
    public List<RiskMethodologyEntity> methodologies(@AuthenticationPrincipal AuthenticatedActor actor) {
        actor.requireRegulator("view-methodologies");
        return methodologyRepository.findAllByStatusOrderByCodeAsc("Approved");
    }

    @GetMapping
    public List<RiskAssessmentEntity> list(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @RequestParam(required = false) UUID institutionId,
            @RequestParam(required = false) String status
    ) {
        actor.requireRegulator("view-risk-assessments");
        return repository.findAllByOrderByReferenceDesc().stream()
                .filter(r -> institutionId == null || r.getInstitutionId().equals(institutionId))
                .filter(r -> status == null || status.isBlank() || r.getStatus().equalsIgnoreCase(status.trim()))
                .toList();
    }

    @GetMapping("/{id}")
    public RiskAssessmentEntity getById(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @PathVariable UUID id
    ) {
        actor.requireRegulator("view-risk-assessment");
        return repository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Risk assessment not found: " + id));
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public RiskAssessmentEntity create(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @Valid @RequestBody CreateAssessmentRequest req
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
        e.setReference("RA-" + req.year() + "-" + String.format("%03d", repository.count() + 1));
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

    @PostMapping("/{id}/submit")
    public RiskAssessmentEntity submit(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @PathVariable UUID id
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

    @PostMapping("/{id}/approve")
    public RiskAssessmentEntity approve(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @PathVariable UUID id,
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

    @PostMapping("/{id}/return")
    public RiskAssessmentEntity returnAssessment(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @PathVariable UUID id,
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
