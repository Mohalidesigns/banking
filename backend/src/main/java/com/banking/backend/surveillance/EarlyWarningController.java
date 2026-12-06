package com.banking.backend.surveillance;

import com.banking.backend.common.exception.ConflictException;
import com.banking.backend.common.security.Workflow;
import com.banking.backend.common.security.SupervisoryAction;
import com.banking.backend.admin.AuditService;
import com.banking.backend.auth.AuthenticatedActor;
import com.banking.backend.common.exception.ResourceNotFoundException;
import com.banking.backend.examination.ExaminationEntity;
import com.banking.backend.examination.ExaminationRepository;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/early-warnings")
public class EarlyWarningController {

    private final EarlyWarningAlertRepository alertRepository;
    private final ExaminationRepository examRepository;
    private final AuditService auditService;

    public EarlyWarningController(
            EarlyWarningAlertRepository alertRepository,
            ExaminationRepository examRepository,
            AuditService auditService
    ) {
        this.alertRepository = alertRepository;
        this.examRepository = examRepository;
        this.auditService = auditService;
    }

    @GetMapping
    public List<EarlyWarningAlertEntity> list(@AuthenticationPrincipal AuthenticatedActor actor) {
        actor.requireRegulator("view-early-warnings");
        return alertRepository.findAllByOrderByReferenceDesc();
    }

    @PostMapping("/{id}/acknowledge")
    public EarlyWarningAlertEntity acknowledge(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @PathVariable UUID id
    ) {
        SupervisoryAction.MANAGE_ALERTS.require(actor);
        EarlyWarningAlertEntity alert = alertRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Alert not found: " + id));
        Workflow.requireStatus("Alert", alert.getReference(), alert.getStatus(), "Open", "New");
        alert.setStatus("Acknowledged");
        alert.setAssignedToName(actor.fullName());
        EarlyWarningAlertEntity saved = alertRepository.save(alert);
        auditService.record(actor, "ALERT_ACKNOWLEDGED", "EarlyWarningAlert", saved.getId().toString(),
                saved.getReference());
        return saved;
    }

    @PostMapping("/{id}/convert-to-exam")
    public EarlyWarningAlertEntity convertToExam(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @PathVariable UUID id
    ) {
        SupervisoryAction.CREATE_EXAMINATION.require(actor);
        EarlyWarningAlertEntity alert = alertRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Alert not found: " + id));
        if ("Escalated".equalsIgnoreCase(alert.getStatus()) || alert.getLinkedExamRef() != null) {
            throw new ConflictException("Alert " + alert.getReference() + " has already been converted to an examination");
        }

        ExaminationEntity exam = new ExaminationEntity();
        exam.setReference("EXM-2026-" + String.format("%03d", examRepository.count() + 100));
        exam.setTitle("Targeted " + alert.getIndicatorCode() + " Review — " + alert.getInstitutionName());
        exam.setInstitutionId(alert.getInstitutionId());
        exam.setInstitutionName(alert.getInstitutionName());
        exam.setExamType("Targeted");
        exam.setStage("Planning");
        exam.setStatus("Scheduled");
        exam.setLeadExaminerName(actor.fullName());
        exam.setPlannedStart(LocalDate.now().plusDays(3));
        exam.setPlannedEnd(LocalDate.now().plusDays(17));
        exam.setScopeSummary("Triggered from " + alert.getReference() + ": " + alert.getTitle());
        ExaminationEntity savedExam = examRepository.save(exam);

        alert.setStatus("Escalated");
        alert.setLinkedExamRef(savedExam.getReference());
        EarlyWarningAlertEntity savedAlert = alertRepository.save(alert);
        auditService.record(actor, "ALERT_CONVERTED_TO_EXAM", "EarlyWarningAlert", savedAlert.getId().toString(),
                savedAlert.getReference() + " -> " + savedExam.getReference());
        return savedAlert;
    }
}
