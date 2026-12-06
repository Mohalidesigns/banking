package com.banking.backend.supervision;

import com.banking.backend.common.reference.ReferenceGenerator;
import com.banking.backend.common.reference.ReferenceGenerator.Ref;
import com.banking.backend.auth.JurisdictionRepository;
import com.banking.backend.common.security.Workflow;
import com.banking.backend.common.security.SupervisoryAction;
import com.banking.backend.admin.AuditService;
import com.banking.backend.auth.AuthenticatedActor;
import com.banking.backend.common.exception.ResourceNotFoundException;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

import java.util.List;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class SupervisoryPlanService {

    private final ReferenceGenerator references;
    private final SupervisoryPlanRepository repository;
    private final JurisdictionRepository jurisdictionRepository;

    private final AuditService auditService;

    public SupervisoryPlanService(SupervisoryPlanRepository repository,
                                     JurisdictionRepository jurisdictionRepository,
                                     AuditService auditService,
            ReferenceGenerator references
    ) {
        this.references = references;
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

    @Transactional(readOnly = true)
    public List<SupervisoryPlanEntity> list(AuthenticatedActor actor) {
        actor.requireRegulator("view-plans");
        return repository.findAllByOrderByPlanYearDescReferenceAsc();
    }

    @Transactional(readOnly = true)
    public SupervisoryPlanEntity getById(
            AuthenticatedActor actor,
            UUID id
    ) {
        actor.requireRegulator("view-plan");
        return repository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Supervisory plan not found: " + id));
    }

    @Transactional
    public SupervisoryPlanEntity create(
            AuthenticatedActor actor,
            CreatePlanRequest req
    ) {
        SupervisoryAction.MANAGE_PLANS.require(actor);
        if (!jurisdictionRepository.existsById(req.jurisdictionId())) {
            throw new ResourceNotFoundException("Jurisdiction not found: " + req.jurisdictionId());
        }
        SupervisoryPlanEntity e = new SupervisoryPlanEntity();
        e.setReference(references.next(Ref.PLAN, req.year()));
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

    @Transactional
    public SupervisoryPlanEntity submit(
            AuthenticatedActor actor,
            UUID id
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

    @Transactional
    public SupervisoryPlanEntity approve(
            AuthenticatedActor actor,
            UUID id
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
