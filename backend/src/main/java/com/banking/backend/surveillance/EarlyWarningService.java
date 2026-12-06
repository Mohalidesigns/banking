package com.banking.backend.surveillance;

import com.banking.backend.common.exception.ConflictException;
import com.banking.backend.common.security.Workflow;
import com.banking.backend.common.security.SupervisoryAction;
import com.banking.backend.admin.AuditService;
import com.banking.backend.auth.AuthenticatedActor;
import com.banking.backend.common.exception.ResourceNotFoundException;
import com.banking.backend.examination.ExaminationEntity;
import com.banking.backend.examination.ExaminationService;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class EarlyWarningService {

    private final EarlyWarningAlertRepository alertRepository;
    private final ExaminationService examinationService;

    private final AuditService auditService;

    public EarlyWarningService(
            EarlyWarningAlertRepository alertRepository,
            ExaminationService examinationService,
            AuditService auditService
    ) {
        this.alertRepository = alertRepository;
        this.examinationService = examinationService;
        this.auditService = auditService;
    }

    @Transactional(readOnly = true)
    public List<EarlyWarningAlertEntity> list(AuthenticatedActor actor) {
        actor.requireRegulator("view-early-warnings");
        return alertRepository.findAllByOrderByReferenceDesc();
    }

    @Transactional
    public EarlyWarningAlertEntity acknowledge(
            AuthenticatedActor actor,
            UUID id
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

    @Transactional
    public EarlyWarningAlertEntity convertToExam(
            AuthenticatedActor actor,
            UUID id
    ) {
        SupervisoryAction.CREATE_EXAMINATION.require(actor);
        EarlyWarningAlertEntity alert = alertRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Alert not found: " + id));
        if ("Escalated".equalsIgnoreCase(alert.getStatus()) || alert.getLinkedExamRef() != null) {
            throw new ConflictException("Alert " + alert.getReference() + " has already been converted to an examination");
        }

        ExaminationEntity savedExam = examinationService.schedule(actor, alert.getInstitutionId(),
                alert.getInstitutionName(),
                "Targeted " + alert.getIndicatorCode() + " Review — " + alert.getInstitutionName(), "Targeted",
                LocalDate.now().plusDays(3), LocalDate.now().plusDays(17),
                "Triggered from " + alert.getReference() + ": " + alert.getTitle());

        alert.setStatus("Escalated");
        alert.setLinkedExamRef(savedExam.getReference());
        EarlyWarningAlertEntity savedAlert = alertRepository.save(alert);
        auditService.record(actor, "ALERT_CONVERTED_TO_EXAM", "EarlyWarningAlert", savedAlert.getId().toString(),
                savedAlert.getReference() + " -> " + savedExam.getReference());
        return savedAlert;
    }
}
