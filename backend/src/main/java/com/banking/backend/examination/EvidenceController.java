package com.banking.backend.examination;

import java.nio.charset.StandardCharsets;
import org.springframework.http.ContentDisposition;
import com.banking.backend.auth.RoleKey;
import com.banking.backend.institution.InstitutionRepository;
import com.banking.backend.common.exception.BadRequestException;
import com.banking.backend.common.security.Workflow;
import com.banking.backend.common.security.SupervisoryAction;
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
    private final ExaminationRepository examinationRepository;
    private final SupervisoryFindingRepository findingRepository;
    private final CorrectiveActionRepository capRepository;
    private final InstitutionRepository institutionRepository;

    public EvidenceController(
            EvidenceItemRepository repository,
            FileStorageService fileStorageService,
            AuditService auditService,
            ExaminationRepository examinationRepository,
            SupervisoryFindingRepository findingRepository,
            CorrectiveActionRepository capRepository,
            InstitutionRepository institutionRepository
    ) {
        this.repository = repository;
        this.fileStorageService = fileStorageService;
        this.auditService = auditService;
        this.examinationRepository = examinationRepository;
        this.findingRepository = findingRepository;
        this.capRepository = capRepository;
        this.institutionRepository = institutionRepository;
    }

    static final String[] CONFIDENTIALITY = {"Internal", "Confidential", "Restricted"};
    static final String PORTAL_CONFIDENTIALITY = "Confidential";

    /**
     * Authorises an evidence upload and validates its links. Portal users may only attach evidence to their
     * own institution's examinations, findings and CAPs; viewers cannot upload; confidentiality is set by the
     * server for portal uploads. Returns the institution id and confidentiality to store.
     */
    private Object[] authoriseUpload(AuthenticatedActor actor, UUID requestedInstitutionId,
                                     UUID examinationId, UUID findingId, UUID capId, String confidentiality) {
        UUID institutionId;
        String level;
        if (actor.isInstitutionRole()) {
            if (actor.role() == RoleKey.INSTITUTION_VIEWER) {
                throw new ForbiddenActionException("upload-evidence", actor.role().getKey(),
                        "Institution viewers cannot upload evidence");
            }
            institutionId = actor.portalInstitutionId();
            level = PORTAL_CONFIDENTIALITY;
        } else {
            SupervisoryAction.UPLOAD_EVIDENCE.require(actor);
            if (requestedInstitutionId == null || !institutionRepository.existsById(requestedInstitutionId)) {
                throw new ResourceNotFoundException("Institution not found: " + requestedInstitutionId);
            }
            institutionId = requestedInstitutionId;
            level = Workflow.requireOneOf("confidentiality", confidentiality, CONFIDENTIALITY);
        }
        if (examinationId != null) {
            UUID owner = examinationRepository.findById(examinationId)
                    .orElseThrow(() -> new ResourceNotFoundException("Examination not found: " + examinationId))
                    .getInstitutionId();
            requireSameInstitution(actor, institutionId, owner, "examination");
        }
        if (findingId != null) {
            UUID owner = findingRepository.findById(findingId)
                    .orElseThrow(() -> new ResourceNotFoundException("Finding not found: " + findingId))
                    .getInstitutionId();
            requireSameInstitution(actor, institutionId, owner, "finding");
        }
        if (capId != null) {
            UUID owner = capRepository.findById(capId)
                    .orElseThrow(() -> new ResourceNotFoundException("Corrective action not found: " + capId))
                    .getInstitutionId();
            requireSameInstitution(actor, institutionId, owner, "corrective action");
        }
        return new Object[]{institutionId, level};
    }

    private void requireSameInstitution(AuthenticatedActor actor, UUID institutionId, UUID owner, String what) {
        if (!institutionId.equals(owner)) {
            if (actor.isInstitutionRole()) {
                throw new ForbiddenActionException("upload-evidence", actor.role().getKey(),
                        "Evidence can only be attached to your own institution's records");
            }
            throw new BadRequestException("The linked " + what + " belongs to a different institution");
        }
    }

    public record UploadEvidenceRequest(
            UUID institutionId,
            UUID examinationId,
            UUID findingId,
            UUID capId,
            @NotBlank String title,
            @NotBlank String category,
            String confidentiality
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
        Object[] auth = authoriseUpload(actor, req.institutionId(), req.examinationId(), req.findingId(),
                req.capId(), req.confidentiality());
        EvidenceItemEntity e = new EvidenceItemEntity();
        e.setReference("EVD-2026-" + String.format("%03d", repository.count() + 1));
        e.setInstitutionId((UUID) auth[0]);
        e.setExaminationId(req.examinationId());
        e.setFindingId(req.findingId());
        e.setCapId(req.capId());
        e.setTitle(req.title().trim());
        e.setCategory(req.category().trim());
        e.setConfidentiality((String) auth[1]);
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
            @RequestParam(value = "institutionId", required = false) UUID institutionId,
            @RequestParam(value = "examinationId", required = false) UUID examinationId,
            @RequestParam(value = "findingId", required = false) UUID findingId,
            @RequestParam(value = "capId", required = false) UUID capId,
            @RequestParam("title") String title,
            @RequestParam("category") String category,
            @RequestParam(value = "confidentiality", required = false) String confidentiality
    ) {
        Object[] auth = authoriseUpload(actor, institutionId, examinationId, findingId, capId, confidentiality);
        EvidenceItemEntity e = new EvidenceItemEntity();
        e.setReference("EVD-2026-" + String.format("%03d", repository.count() + 1));
        e.setInstitutionId((UUID) auth[0]);
        e.setExaminationId(examinationId);
        e.setFindingId(findingId);
        e.setCapId(capId);
        e.setTitle(title.trim());
        e.setCategory(category.trim());
        e.setConfidentiality((String) auth[1]);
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
                .header(HttpHeaders.CONTENT_DISPOSITION, ContentDisposition.attachment()
                        .filename(filename, StandardCharsets.UTF_8).build().toString())
                .contentType(MediaType.APPLICATION_OCTET_STREAM)
                .body(resource);
    }
}
