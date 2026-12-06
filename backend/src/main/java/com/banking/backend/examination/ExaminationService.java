package com.banking.backend.examination;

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

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ExaminationService {

    private final ReferenceGenerator references;
    private final ExaminationRepository repository;
    private final InstitutionRepository institutionRepository;

    private final AuditService auditService;

    public ExaminationService(
            ExaminationRepository repository,
            InstitutionRepository institutionRepository,
            AuditService auditService,
            ReferenceGenerator references
    ) {
        this.references = references;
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

    @Transactional(readOnly = true)
    public List<ExaminationEntity> list(AuthenticatedActor actor) {
        actor.requireRegulator("view-examinations");
        return repository.findAllByOrderByPlannedStartDesc();
    }

    @Transactional(readOnly = true)
    public ExaminationEntity getById(
            AuthenticatedActor actor,
            UUID id
    ) {
        actor.requireRegulator("view-examination");
        return repository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Examination not found: " + id));
    }

    @Transactional
    public ExaminationEntity create(
            AuthenticatedActor actor,
            CreateExamRequest req
    ) {
        SupervisoryAction.CREATE_EXAMINATION.require(actor);
        InstitutionEntity inst = institutionRepository.findById(req.institutionId())
                .orElseThrow(() -> new ResourceNotFoundException("Institution not found: " + req.institutionId()));

        return schedule(actor, inst.getId(), inst.getTradingName(), req.title().trim(), req.examType().trim(),
                LocalDate.parse(req.plannedStart()), LocalDate.parse(req.plannedEnd()), req.scopeSummary());
    }

    /** Shared create logic (also used by early-warning convert-to-exam); caller must hold CREATE_EXAMINATION. */
    @Transactional
    public ExaminationEntity schedule(AuthenticatedActor actor, UUID institutionId, String institutionName,
                                      String title, String examType, LocalDate plannedStart, LocalDate plannedEnd,
                                      String scopeSummary) {
        SupervisoryAction.CREATE_EXAMINATION.require(actor);
        ExaminationEntity e = new ExaminationEntity();
        e.setReference(references.next(Ref.EXAMINATION));
        e.setTitle(title);
        e.setInstitutionId(institutionId);
        e.setInstitutionName(institutionName);
        e.setExamType(examType);
        e.setStage("Planning");
        e.setStatus("Scheduled");
        e.setLeadExaminerName(actor.fullName());
        e.setPlannedStart(plannedStart);
        e.setPlannedEnd(plannedEnd);
        e.setScopeSummary(scopeSummary);

        ExaminationEntity saved = repository.save(e);
        auditService.record(actor, "EXAMINATION_CREATED", "Examination", saved.getId().toString(),
                saved.getReference() + " for " + saved.getInstitutionName());
        return saved;
    }

    @Transactional
    public ExaminationEntity updateStage(
            AuthenticatedActor actor,
            UUID id,
            StageUpdateRequest req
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
