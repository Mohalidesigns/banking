package com.banking.backend.surveillance;

import com.banking.backend.common.exception.ConflictException;
import com.banking.backend.common.security.Workflow;
import com.banking.backend.common.security.SupervisoryAction;
import java.nio.charset.StandardCharsets;
import org.springframework.http.ContentDisposition;
import com.banking.backend.admin.AuditService;
import com.banking.backend.auth.AuthenticatedActor;
import com.banking.backend.auth.RoleKey;
import com.banking.backend.common.exception.ForbiddenActionException;
import com.banking.backend.common.exception.ResourceNotFoundException;
import com.banking.backend.common.storage.FileStorageService;
import jakarta.validation.constraints.NotBlank;
import org.springframework.core.io.Resource;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.multipart.MultipartFile;

import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ReturnsService {

    private final ReturnSubmissionRepository repository;
    private final FileStorageService fileStorageService;

    private final AuditService auditService;

    public ReturnsService(
            ReturnSubmissionRepository repository,
            FileStorageService fileStorageService,
            AuditService auditService
    ) {
        this.repository = repository;
        this.fileStorageService = fileStorageService;
        this.auditService = auditService;
    }

    public record SubmitReturnRequest(@NotBlank String fileName) {}

    public record ReviewReturnRequest(@NotBlank String decision, String notes) {}

    @Transactional(readOnly = true)
    public List<ReturnSubmissionEntity> list(AuthenticatedActor actor) {
        if (actor.isInstitutionRole()) {
            return repository.findAllByInstitutionIdOrderByDueDateAsc(actor.portalInstitutionId());
        }
        return repository.findAllByOrderByDueDateAsc();
    }

    /** Only the owning institution's administrator/submitter may file a return, and never once accepted. */
    private static void requireSubmitter(AuthenticatedActor actor, ReturnSubmissionEntity sub) {
        if (!actor.isInstitutionRole() || actor.role() == RoleKey.INSTITUTION_VIEWER
                || !sub.getInstitutionId().equals(actor.portalInstitutionId())) {
            throw new ForbiddenActionException("submit-return", actor.role().getKey(),
                    "Not permitted to submit this return");
        }
        if ("Accepted".equalsIgnoreCase(sub.getStatus()) || "Submitted".equalsIgnoreCase(sub.getStatus())) {
            throw new ConflictException("Return " + sub.getReference() + " is " + sub.getStatus()
                    + " and cannot be resubmitted");
        }
    }

    @Transactional
    public ReturnSubmissionEntity submit(
            AuthenticatedActor actor,
            UUID id,
            SubmitReturnRequest req
    ) {
        ReturnSubmissionEntity sub = repository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Return submission not found: " + id));
        requireSubmitter(actor, sub);
        sub.setFileName(req.fileName().trim());
        sub.setSubmittedAt(Instant.now());
        sub.setStatus("Submitted");
        sub.setReviewStatus("Awaiting Review");
        sub.setValidationStatus("Passed");
        sub.setVersion(sub.getVersion() + 1);
        ReturnSubmissionEntity saved = repository.save(sub);
        auditService.record(actor, "RETURN_SUBMITTED", "ReturnSubmission", saved.getId().toString(),
                saved.getReference() + " v" + saved.getVersion());
        return saved;
    }

    @Transactional
    public ReturnSubmissionEntity uploadReturnFile(
            AuthenticatedActor actor,
            UUID id,
            MultipartFile file
    ) {
        ReturnSubmissionEntity sub = repository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Return submission not found: " + id));
        requireSubmitter(actor, sub);
        String storagePath = fileStorageService.store("returns", sub.getId(), file);
        sub.setFileName(file.getOriginalFilename() != null ? file.getOriginalFilename() : sub.getReference() + ".xlsx");
        sub.setStoragePath(storagePath);
        sub.setSubmittedAt(Instant.now());
        sub.setStatus("Submitted");
        sub.setReviewStatus("Awaiting Review");
        sub.setValidationStatus("Passed");
        sub.setVersion(sub.getVersion() + 1);
        ReturnSubmissionEntity saved = repository.save(sub);
        auditService.record(actor, "RETURN_FILE_UPLOADED", "ReturnSubmission", saved.getId().toString(),
                saved.getReference() + " v" + saved.getVersion() + " (" + saved.getFileName() + ")");
        return saved;
    }

    @Transactional(readOnly = true)
    public ResponseEntity<Resource> downloadReturnFile(
            AuthenticatedActor actor,
            UUID id
    ) {
        ReturnSubmissionEntity sub = repository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Return submission not found: " + id));
        if (actor.isInstitutionRole() && !sub.getInstitutionId().equals(actor.portalInstitutionId())) {
            throw new ForbiddenActionException("download-return", actor.role().getKey(),
                    "Not permitted to download this return");
        }
        Resource resource = fileStorageService.loadAsResource(sub.getStoragePath());
        String filename = sub.getFileName() != null ? sub.getFileName() : sub.getReference() + ".bin";
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, ContentDisposition.attachment()
                        .filename(filename, StandardCharsets.UTF_8).build().toString())
                .contentType(MediaType.APPLICATION_OCTET_STREAM)
                .body(resource);
    }

    @Transactional
    public ReturnSubmissionEntity review(
            AuthenticatedActor actor,
            UUID id,
            ReviewReturnRequest req
    ) {
        SupervisoryAction.REVIEW_RETURN.require(actor);
        ReturnSubmissionEntity sub = repository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Return submission not found: " + id));
        Workflow.requireStatus("Return", sub.getReference(), sub.getStatus(), "Submitted");
        String decision = Workflow.requireOneOf("decision", req.decision(), "Accepted", "Rejected");
        sub.setStatus(decision);
        sub.setReviewStatus(decision);
        sub.setReviewerNotes(req.notes());
        ReturnSubmissionEntity saved = repository.save(sub);
        auditService.record(actor, "RETURN_REVIEWED", "ReturnSubmission", saved.getId().toString(),
                saved.getReference() + " -> " + saved.getReviewStatus());
        return saved;
    }
}
