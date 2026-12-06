package com.banking.backend.examination;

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
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/examinations")
public class ExaminationController {

    private final ExaminationRepository repository;
    private final InstitutionRepository institutionRepository;
    private final AuditService auditService;

    public ExaminationController(
            ExaminationRepository repository,
            InstitutionRepository institutionRepository,
            AuditService auditService
    ) {
        this.repository = repository;
        this.institutionRepository = institutionRepository;
        this.auditService = auditService;
    }

    public record CreateExamRequest(
            @NotBlank String title,
            @NotNull UUID institutionId,
            @NotBlank String examType,
            @NotBlank String plannedStart,
            @NotBlank String plannedEnd,
            String scopeSummary
    ) {}

    static final String[] STAGES = {"Planning", "Pre-Examination", "Fieldwork", "Reporting", "Exit Meeting", "Follow-up", "Closed"};
    static final String[] STATUSES = {"Scheduled", "In Progress", "Overdue", "On Hold", "Completed", "Closed"};

    public record StageUpdateRequest(@NotBlank String stage, @NotBlank String status) {}

    @GetMapping
    public List<ExaminationEntity> list(@AuthenticationPrincipal AuthenticatedActor actor) {
        actor.requireRegulator("view-examinations");
        return repository.findAllByOrderByPlannedStartDesc();
    }

    @GetMapping("/{id}")
    public ExaminationEntity getById(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @PathVariable UUID id
    ) {
        actor.requireRegulator("view-examination");
        return repository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Examination not found: " + id));
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public ExaminationEntity create(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @Valid @RequestBody CreateExamRequest req
    ) {
        SupervisoryAction.CREATE_EXAMINATION.require(actor);
        InstitutionEntity inst = institutionRepository.findById(req.institutionId())
                .orElseThrow(() -> new ResourceNotFoundException("Institution not found: " + req.institutionId()));

        ExaminationEntity e = new ExaminationEntity();
        e.setReference("EXM-2026-" + String.format("%03d", repository.count() + 100));
        e.setTitle(req.title().trim());
        e.setInstitutionId(inst.getId());
        e.setInstitutionName(inst.getTradingName());
        e.setExamType(req.examType().trim());
        e.setStage("Planning");
        e.setStatus("Scheduled");
        e.setLeadExaminerName(actor.fullName());
        e.setPlannedStart(LocalDate.parse(req.plannedStart()));
        e.setPlannedEnd(LocalDate.parse(req.plannedEnd()));
        e.setScopeSummary(req.scopeSummary());

        ExaminationEntity saved = repository.save(e);
        auditService.record(actor, "EXAMINATION_CREATED", "Examination", saved.getId().toString(),
                saved.getReference() + " for " + saved.getInstitutionName());
        return saved;
    }

    @PostMapping("/{id}/stage")
    public ExaminationEntity updateStage(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @PathVariable UUID id,
            @Valid @RequestBody StageUpdateRequest req
    ) {
        SupervisoryAction.MANAGE_EXAMINATION_STAGE.require(actor);
        ExaminationEntity e = repository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Examination not found: " + id));
        if ("Completed".equalsIgnoreCase(e.getStatus()) || "Closed".equalsIgnoreCase(e.getStatus())) {
            throw new com.banking.backend.common.exception.ConflictException(
                    "Examination " + e.getReference() + " is " + e.getStatus() + " and can no longer change stage");
        }
        e.setStage(Workflow.requireOneOf("stage", req.stage(), STAGES));
        e.setStatus(Workflow.requireOneOf("status", req.status(), STATUSES));
        ExaminationEntity saved = repository.save(e);
        auditService.record(actor, "EXAMINATION_STAGE_UPDATED", "Examination", saved.getId().toString(),
                saved.getReference() + " -> " + saved.getStage());
        return saved;
    }
}
