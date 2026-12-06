package com.banking.backend.supervision;

import com.banking.backend.auth.JurisdictionRepository;
import com.banking.backend.common.security.Workflow;
import com.banking.backend.common.security.SupervisoryAction;
import com.banking.backend.admin.AuditService;
import com.banking.backend.auth.AuthenticatedActor;
import com.banking.backend.auth.RoleKey;
import com.banking.backend.common.exception.ForbiddenActionException;
import com.banking.backend.common.exception.ResourceNotFoundException;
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

import java.util.List;
import java.util.Set;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/supervisory-plans")
public class SupervisoryPlanController {


    private final SupervisoryPlanRepository repository;
    private final JurisdictionRepository jurisdictionRepository;
    private final AuditService auditService;

    public SupervisoryPlanController(SupervisoryPlanRepository repository,
                                     JurisdictionRepository jurisdictionRepository,
                                     AuditService auditService) {
        this.repository = repository;
        this.jurisdictionRepository = jurisdictionRepository;
        this.auditService = auditService;
    }

    public record CreatePlanRequest(
            @NotBlank String name,
            int year,
            @NotBlank String cycle,
            String quarter,
            @NotNull UUID jurisdictionId,
            String coverageNote,
            boolean submit
    ) {}

    @GetMapping
    public List<SupervisoryPlanEntity> list(@AuthenticationPrincipal AuthenticatedActor actor) {
        actor.requireRegulator("view-plans");
        return repository.findAllByOrderByPlanYearDescReferenceAsc();
    }

    @GetMapping("/{id}")
    public SupervisoryPlanEntity getById(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @PathVariable UUID id
    ) {
        actor.requireRegulator("view-plan");
        return repository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Supervisory plan not found: " + id));
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public SupervisoryPlanEntity create(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @Valid @RequestBody CreatePlanRequest req
    ) {
        SupervisoryAction.MANAGE_PLANS.require(actor);
        if (!jurisdictionRepository.existsById(req.jurisdictionId())) {
            throw new ResourceNotFoundException("Jurisdiction not found: " + req.jurisdictionId());
        }
        SupervisoryPlanEntity e = new SupervisoryPlanEntity();
        e.setReference("PLAN-" + req.year() + "-" + String.format("%03d", repository.count() + 1));
        e.setName(req.name().trim());
        e.setPlanYear(req.year());
        e.setCycle(req.cycle().trim());
        e.setQuarter(req.quarter());
        e.setJurisdictionId(req.jurisdictionId());
        e.setLeadName(actor.fullName());
        e.setStatus(req.submit() ? "In Review" : "Draft");
        e.setCoverageNote(req.coverageNote());
        SupervisoryPlanEntity saved = repository.save(e);
        auditService.record(actor, "SUPERVISORY_PLAN_CREATED", "SupervisoryPlan", saved.getId().toString(),
                saved.getReference() + " (" + saved.getStatus() + ")");
        return saved;
    }

    @PostMapping("/{id}/submit")
    public SupervisoryPlanEntity submit(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @PathVariable UUID id
    ) {
        SupervisoryAction.MANAGE_PLANS.require(actor);
        SupervisoryPlanEntity e = repository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Supervisory plan not found: " + id));
        Workflow.requireStatus("Supervisory plan", e.getReference(), e.getStatus(), "Draft");
        e.setStatus("In Review");
        SupervisoryPlanEntity saved = repository.save(e);
        auditService.record(actor, "SUPERVISORY_PLAN_SUBMITTED", "SupervisoryPlan", saved.getId().toString(),
                saved.getReference() + " submitted for approval");
        return saved;
    }

    @PostMapping("/{id}/approve")
    public SupervisoryPlanEntity approve(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @PathVariable UUID id
    ) {
        SupervisoryAction.APPROVE_PLANS.require(actor);
        SupervisoryPlanEntity e = repository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Supervisory plan not found: " + id));
        Workflow.requireStatus("Supervisory plan", e.getReference(), e.getStatus(), "In Review");
        Workflow.requireDifferentActor(actor, e.getCreatedBy(), "approve-plans");
        e.setStatus("Approved");
        SupervisoryPlanEntity saved = repository.save(e);
        auditService.record(actor, "SUPERVISORY_PLAN_APPROVED", "SupervisoryPlan", saved.getId().toString(),
                saved.getReference() + " approved");
        return saved;
    }
}
