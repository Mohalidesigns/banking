package com.banking.backend.examination;

import com.banking.backend.admin.AuditService;
import com.banking.backend.auth.AuthenticatedActor;
import com.banking.backend.common.exception.ForbiddenActionException;
import com.banking.backend.common.exception.ResourceNotFoundException;
import com.banking.backend.common.storage.FileStorageService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import org.springframework.core.io.Resource;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/evidence")
public class EvidenceController {

    private final EvidenceItemRepository repository;
    private final FileStorageService fileStorageService;
    private final AuditService auditService;

    public EvidenceController(
            EvidenceItemRepository repository,
            FileStorageService fileStorageService,
            AuditService auditService
    ) {
        this.repository = repository;
        this.fileStorageService = fileStorageService;
        this.auditService = auditService;
    }

    public record UploadEvidenceRequest(
            @NotNull UUID institutionId,
            UUID examinationId,
            UUID findingId,
            UUID capId,
            @NotBlank String title,
            @NotBlank String category,
            @NotBlank String confidentiality
    ) {}

    @GetMapping
    public List<EvidenceItemEntity> list(@AuthenticationPrincipal AuthenticatedActor actor) {
        if (actor.isInstitutionRole()) {
            return repository.findAllByOrderByUploadedAtDesc().stream()
                    .filter(e -> e.getInstitutionId().equals(actor.portalInstitutionId()))
                    .filter(e -> !"Restricted".equalsIgnoreCase(e.getConfidentiality()))
                    .toList();
        }
        return repository.findAllByOrderByUploadedAtDesc();
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public EvidenceItemEntity upload(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @Valid @RequestBody UploadEvidenceRequest req
    ) {
        EvidenceItemEntity e = new EvidenceItemEntity();
        e.setReference("EVD-2026-" + String.format("%03d", repository.count() + 1));
        e.setInstitutionId(actor.isInstitutionRole() ? actor.portalInstitutionId() : req.institutionId());
        e.setExaminationId(req.examinationId());
        e.setFindingId(req.findingId());
        e.setCapId(req.capId());
        e.setTitle(req.title().trim());
        e.setCategory(req.category().trim());
        e.setConfidentiality(req.confidentiality().trim());
        e.setReviewStatus("Pending Review");
        e.setUploadedBy(actor.fullName());

        EvidenceItemEntity saved = repository.save(e);
        auditService.record(actor, "EVIDENCE_UPLOADED", "Evidence", saved.getId().toString(),
                saved.getReference() + " (" + saved.getTitle() + ")");
        return saved;
    }

    @PostMapping(value = "/upload", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    public EvidenceItemEntity uploadFile(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @RequestParam("file") MultipartFile file,
            @RequestParam("institutionId") UUID institutionId,
            @RequestParam(value = "examinationId", required = false) UUID examinationId,
            @RequestParam(value = "findingId", required = false) UUID findingId,
            @RequestParam(value = "capId", required = false) UUID capId,
            @RequestParam("title") String title,
            @RequestParam("category") String category,
            @RequestParam("confidentiality") String confidentiality
    ) {
        EvidenceItemEntity e = new EvidenceItemEntity();
        e.setReference("EVD-2026-" + String.format("%03d", repository.count() + 1));
        e.setInstitutionId(actor.isInstitutionRole() ? actor.portalInstitutionId() : institutionId);
        e.setExaminationId(examinationId);
        e.setFindingId(findingId);
        e.setCapId(capId);
        e.setTitle(title.trim());
        e.setCategory(category.trim());
        e.setConfidentiality(confidentiality.trim());
        e.setReviewStatus("Pending Review");
        e.setUploadedBy(actor.fullName());

        EvidenceItemEntity saved = repository.save(e);
        String storagePath = fileStorageService.store("evidence", saved.getId(), file);
        saved.setStoragePath(storagePath);
        saved = repository.save(saved);

        auditService.record(actor, "EVIDENCE_FILE_UPLOADED", "Evidence", saved.getId().toString(),
                saved.getReference() + " (" + file.getOriginalFilename() + ")");
        return saved;
    }

    @GetMapping("/{id}/download")
    public ResponseEntity<Resource> download(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @PathVariable UUID id
    ) {
        EvidenceItemEntity item = repository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Evidence item not found: " + id));
        if (actor.isInstitutionRole()) {
            if (!item.getInstitutionId().equals(actor.portalInstitutionId())
                    || "Restricted".equalsIgnoreCase(item.getConfidentiality())) {
                throw new ForbiddenActionException("download-evidence", actor.role().getKey(),
                        "Not permitted to download this evidence item");
            }
        }
        Resource resource = fileStorageService.loadAsResource(item.getStoragePath());
        String filename = resource.getFilename() != null ? resource.getFilename() : item.getReference() + ".bin";
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + filename + "\"")
                .contentType(MediaType.APPLICATION_OCTET_STREAM)
                .body(resource);
    }
}
