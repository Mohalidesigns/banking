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
import jakarta.validation.constraints.NotBlank;
import org.springframework.core.io.Resource;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class EvidenceService {

    private final EvidenceItemRepository repository;
    private final FileStorageService fileStorageService;

    private final AuditService auditService;
    private final ExaminationRepository examinationRepository;

    private final SupervisoryFindingRepository findingRepository;
    private final CorrectiveActionRepository capRepository;

    private final InstitutionRepository institutionRepository;

    public EvidenceService(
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

    @Transactional(readOnly = true)
    public List<EvidenceItemEntity> list(AuthenticatedActor actor) {
        if (actor.isInstitutionRole()) {
            return repository.findAllByOrderByUploadedAtDesc().stream()
                    .filter(e -> e.getInstitutionId().equals(actor.portalInstitutionId()))
                    .filter(e -> !"Restricted".equalsIgnoreCase(e.getConfidentiality()))
                    .toList();
        }
        return repository.findAllByOrderByUploadedAtDesc();
    }

    @Transactional
    public EvidenceItemEntity upload(
            AuthenticatedActor actor,
            UploadEvidenceRequest req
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

    @Transactional
    public EvidenceItemEntity uploadFile(
            AuthenticatedActor actor,
            MultipartFile file,
            UUID institutionId,
            UUID examinationId,
            UUID findingId,
            UUID capId,
            String title,
            String category,
            String confidentiality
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

    @Transactional(readOnly = true)
    public ResponseEntity<Resource> download(
            AuthenticatedActor actor,
            UUID id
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
