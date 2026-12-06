package com.banking.backend.portal;

import com.banking.backend.common.reference.ReferenceGenerator;
import com.banking.backend.common.reference.ReferenceGenerator.Ref;
import com.banking.backend.portal.dto.PortalDtos.InstitutionDocumentDto;
import java.nio.charset.StandardCharsets;
import org.springframework.http.ContentDisposition;
import com.banking.backend.admin.AuditService;
import com.banking.backend.auth.AppUserEntity;
import com.banking.backend.auth.AppUserRepository;
import com.banking.backend.auth.AuthenticatedActor;
import com.banking.backend.auth.RoleKey;
import com.banking.backend.auth.TotpService;
import com.banking.backend.common.exception.BadRequestException;
import com.banking.backend.common.exception.ConflictException;
import com.banking.backend.common.exception.ForbiddenActionException;
import com.banking.backend.common.exception.ResourceNotFoundException;
import com.banking.backend.common.mail.EmailNotificationService;
import com.banking.backend.common.security.TemporaryPasswords;
import com.banking.backend.common.storage.FileStorageService;
import com.banking.backend.enforcement.DirectiveRepository;
import com.banking.backend.examination.CorrectiveActionRepository;
import com.banking.backend.institution.InstitutionEntity;
import com.banking.backend.institution.InstitutionRepository;
import com.banking.backend.regulatory.CorrespondenceRepository;
import com.banking.backend.surveillance.ReturnSubmissionRepository;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import org.springframework.core.io.Resource;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;
import java.util.Set;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class PortalService {

    private final ReferenceGenerator references;
    private static final Set<String> PORTAL_VISIBLE_STATUSES = Set.of(
            "Issued", "Acknowledged", "Responded", "Complied", "Closed"
    );

    private final InstitutionRepository institutionRepository;
    private final InstitutionDocumentRepository documentRepository;

    private final PortalMessageRepository messageRepository;
    private final ReturnSubmissionRepository returnRepository;

    private final CorrectiveActionRepository capRepository;
    private final DirectiveRepository directiveRepository;

    private final CorrespondenceRepository correspondenceRepository;
    private final AppUserRepository userRepository;

    private final PasswordEncoder passwordEncoder;
    private final EmailNotificationService emailNotificationService;

    private final FileStorageService fileStorageService;
    private final TotpService totpService;

    private final AuditService auditService;

    public PortalService(
            InstitutionRepository institutionRepository,
            InstitutionDocumentRepository documentRepository,
            PortalMessageRepository messageRepository,
            ReturnSubmissionRepository returnRepository,
            CorrectiveActionRepository capRepository,
            DirectiveRepository directiveRepository,
            CorrespondenceRepository correspondenceRepository,
            AppUserRepository userRepository,
            PasswordEncoder passwordEncoder,
            EmailNotificationService emailNotificationService,
            FileStorageService fileStorageService,
            TotpService totpService,
            AuditService auditService,
            ReferenceGenerator references
    ) {
        this.references = references;
        this.institutionRepository = institutionRepository;
        this.documentRepository = documentRepository;
        this.messageRepository = messageRepository;
        this.returnRepository = returnRepository;
        this.capRepository = capRepository;
        this.directiveRepository = directiveRepository;
        this.correspondenceRepository = correspondenceRepository;
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.emailNotificationService = emailNotificationService;
        this.fileStorageService = fileStorageService;
        this.totpService = totpService;
        this.auditService = auditService;
    }

    public record PortalDashboardDto(
            UUID institutionId,
            String institutionCode,
            String institutionName,
            long pendingOrOverdueReturns,
            long openCaps,
            long issuedDirectives,
            long activeCorrespondence,
            long unreadMessages
    ) {}

    public record PortalDocumentsResponse(
            List<InstitutionDocumentDto> documents,
            long withheldRestrictedCount
    ) {}

    public record UploadDocumentRequest(
            @NotBlank String title,
            @NotBlank String category,
            @NotBlank String fileName
    ) {}

    public record SendMessageRequest(
            @NotBlank String recipientUnit,
            @NotBlank String subject,
            @NotBlank String body,
            String relatedRef
    ) {}

    public record PortalProfileDto(
            UUID id,
            String code,
            String legalName,
            String tradingName,
            String licenceNumber,
            String licenceType,
            String licenceStatus,
            String category,
            String region,
            String registeredAddress,
            String website,
            String officialContactName,
            String officialContactEmail,
            String liaisonName,
            String liaisonEmail
    ) {}

    public record PortalUserDto(
            UUID id,
            String fullName,
            String email,
            String roleKey,
            String jobTitle,
            boolean active
    ) {}

    public record CreatePortalUserRequest(
            @NotBlank String fullName,
            @NotBlank @Email String email,
            @NotBlank String roleKey,
            @NotBlank String jobTitle
    ) {}

    private UUID requirePortalInstitution(AuthenticatedActor actor, String action) {
        if (!actor.isInstitutionRole() || actor.portalInstitutionId() == null) {
            throw new ForbiddenActionException(action, actor.role().getKey(),
                    "Endpoint requires an institution portal role");
        }
        return actor.portalInstitutionId();
    }

    @Transactional(readOnly = true)
    public PortalDashboardDto dashboard(AuthenticatedActor actor) {
        UUID instId = requirePortalInstitution(actor, "view-portal-dashboard");
        InstitutionEntity inst = institutionRepository.findById(instId)
                .orElseThrow(() -> new ResourceNotFoundException("Institution not found: " + instId));

        long pendingReturns = returnRepository.countByInstitutionIdAndStatusNotIgnoreCase(instId, "Submitted");
        long openCaps = capRepository.countByInstitutionIdAndStatusNotIgnoreCase(instId, "Closed");
        long issuedDirectives = directiveRepository.countByInstitutionIdAndStatusIn(instId, PORTAL_VISIBLE_STATUSES);
        long activeCorrespondence = correspondenceRepository.countByInstitutionIdAndStatusIn(instId, PORTAL_VISIBLE_STATUSES);
        long unreadMessages = messageRepository.countByInstitutionIdAndReadFalse(instId);

        return new PortalDashboardDto(
                inst.getId(),
                inst.getCode(),
                inst.getTradingName(),
                pendingReturns,
                openCaps,
                issuedDirectives,
                activeCorrespondence,
                unreadMessages
        );
    }

    @Transactional(readOnly = true)
    public PortalDocumentsResponse listDocuments(
            AuthenticatedActor actor,
            UUID institutionId
    ) {
        UUID targetId = actor.isInstitutionRole()
                ? requirePortalInstitution(actor, "view-portal-documents")
                : (institutionId != null ? institutionId : null);
        if (targetId == null) {
            throw new BadRequestException("institutionId is required for regulator document queries");
        }
        if (actor.isInstitutionRole()) {
            long restricted = documentRepository.countByInstitutionIdAndHandlingClassIgnoreCase(targetId, "Restricted");
            List<InstitutionDocumentEntity> visible = documentRepository
                    .findAllByInstitutionIdAndHandlingClassNotIgnoreCaseOrderByCreatedAtDesc(targetId, "Restricted");
            return new PortalDocumentsResponse(visible.stream().map(InstitutionDocumentDto::from).toList(), restricted);
        }
        return new PortalDocumentsResponse(
                documentRepository.findAllByInstitutionIdOrderByCreatedAtDesc(targetId).stream()
                        .map(InstitutionDocumentDto::from).toList(), 0);
    }

    @Transactional
    public InstitutionDocumentEntity uploadDocument(
            AuthenticatedActor actor,
            UploadDocumentRequest req
    ) {
        UUID instId = requirePortalInstitution(actor, "upload-portal-document");
        if (actor.role() == RoleKey.INSTITUTION_VIEWER) {
            throw new ForbiddenActionException("upload-portal-document", actor.role().getKey(),
                    "Institution viewers cannot upload documents");
        }
        InstitutionDocumentEntity doc = new InstitutionDocumentEntity();
        doc.setReference(references.next(Ref.DOCUMENT));
        doc.setInstitutionId(instId);
        doc.setTitle(req.title().trim());
        doc.setCategory(req.category().trim());
        doc.setHandlingClass("Official");
        doc.setFileName(req.fileName().trim());
        doc.setUploadedByName(actor.fullName());

        InstitutionDocumentEntity saved = documentRepository.save(doc);
        auditService.record(actor, "PORTAL_DOCUMENT_UPLOADED", "InstitutionDocument",
                saved.getId().toString(), saved.getReference());
        return saved;
    }

    @Transactional
    public InstitutionDocumentEntity uploadDocumentFile(
            AuthenticatedActor actor,
            MultipartFile file,
            String title,
            String category
    ) {
        UUID instId = requirePortalInstitution(actor, "upload-portal-document");
        if (actor.role() == RoleKey.INSTITUTION_VIEWER) {
            throw new ForbiddenActionException("upload-portal-document", actor.role().getKey(),
                    "Institution viewers cannot upload documents");
        }
        InstitutionDocumentEntity doc = new InstitutionDocumentEntity();
        doc.setReference(references.next(Ref.DOCUMENT));
        doc.setInstitutionId(instId);
        doc.setTitle(title.trim());
        doc.setCategory(category.trim());
        doc.setHandlingClass("Official");
        doc.setFileName(file.getOriginalFilename() != null ? file.getOriginalFilename() : "document.bin");
        doc.setUploadedByName(actor.fullName());

        InstitutionDocumentEntity saved = documentRepository.save(doc);
        String storagePath = fileStorageService.store("portal-documents", saved.getId(), file);
        saved.setStoragePath(storagePath);
        saved = documentRepository.save(saved);

        auditService.record(actor, "PORTAL_DOCUMENT_FILE_UPLOADED", "InstitutionDocument",
                saved.getId().toString(), saved.getReference() + " (" + saved.getFileName() + ")");
        return saved;
    }

    @Transactional(readOnly = true)
    public ResponseEntity<Resource> downloadDocument(
            AuthenticatedActor actor,
            UUID id
    ) {
        InstitutionDocumentEntity doc = documentRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Document not found: " + id));
        if (actor.isInstitutionRole()) {
            if (!doc.getInstitutionId().equals(actor.portalInstitutionId())
                    || "Restricted".equalsIgnoreCase(doc.getHandlingClass())) {
                throw new ForbiddenActionException("download-portal-document", actor.role().getKey(),
                        "Not permitted to download this document");
            }
        }
        Resource resource = fileStorageService.loadAsResource(doc.getStoragePath());
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, ContentDisposition.attachment()
                        .filename(doc.getFileName(), StandardCharsets.UTF_8).build().toString())
                .contentType(MediaType.APPLICATION_OCTET_STREAM)
                .body(resource);
    }

    @Transactional(readOnly = true)
    public List<PortalMessageEntity> listMessages(AuthenticatedActor actor) {
        UUID instId = requirePortalInstitution(actor, "view-portal-messages");
        return messageRepository.findAllByInstitutionIdOrderByCreatedAtDesc(instId);
    }

    @Transactional
    public PortalMessageEntity sendMessage(
            AuthenticatedActor actor,
            SendMessageRequest req
    ) {
        UUID instId = requirePortalInstitution(actor, "send-portal-message");
        if (actor.role() == RoleKey.INSTITUTION_VIEWER) {
            throw new ForbiddenActionException("send-portal-message", actor.role().getKey(),
                    "Institution viewers cannot send messages");
        }
        PortalMessageEntity msg = new PortalMessageEntity();
        msg.setInstitutionId(instId);
        msg.setDirection("Outbound");
        msg.setSenderName(actor.fullName());
        msg.setRecipientUnit(req.recipientUnit().trim());
        msg.setSubject(req.subject().trim());
        msg.setBody(req.body().trim());
        msg.setRelatedRef(req.relatedRef());
        msg.setRead(true);

        PortalMessageEntity saved = messageRepository.save(msg);
        auditService.record(actor, "PORTAL_MESSAGE_SENT", "PortalMessage",
                saved.getId().toString(), saved.getSubject());
        return saved;
    }

    @Transactional
    public PortalMessageEntity markMessageRead(
            AuthenticatedActor actor,
            UUID id
    ) {
        UUID instId = requirePortalInstitution(actor, "read-portal-message");
        PortalMessageEntity msg = messageRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Message not found: " + id));
        if (!msg.getInstitutionId().equals(instId)) {
            throw new ForbiddenActionException("read-portal-message", actor.role().getKey(),
                    "Message does not belong to your institution");
        }
        msg.setRead(true);
        return messageRepository.save(msg);
    }

    @Transactional
    public List<PortalMessageEntity> markAllRead(AuthenticatedActor actor) {
        UUID instId = requirePortalInstitution(actor, "read-portal-message");
        List<PortalMessageEntity> messages = messageRepository.findAllByInstitutionIdOrderByCreatedAtDesc(instId);
        messages.forEach(m -> m.setRead(true));
        return messageRepository.saveAll(messages);
    }

    /**
     * Spec §11.4: Returns institution profile WITHOUT regulator-internal riskNotes or supervisoryAction.
     */
    @Transactional(readOnly = true)
    public PortalProfileDto profile(AuthenticatedActor actor) {
        UUID instId = requirePortalInstitution(actor, "view-portal-profile");
        InstitutionEntity inst = institutionRepository.findById(instId)
                .orElseThrow(() -> new ResourceNotFoundException("Institution not found: " + instId));
        return new PortalProfileDto(
                inst.getId(),
                inst.getCode(),
                inst.getLegalName(),
                inst.getTradingName(),
                inst.getLicenceNumber(),
                inst.getLicenceType(),
                inst.getLicenceStatus(),
                inst.getCategory(),
                inst.getRegion(),
                inst.getRegisteredAddress(),
                inst.getWebsite(),
                inst.getOfficialContactName(),
                inst.getOfficialContactEmail(),
                inst.getLiaisonName(),
                inst.getLiaisonEmail()
        );
    }

    @Transactional(readOnly = true)
    public List<PortalUserDto> listUsers(AuthenticatedActor actor) {
        UUID instId = requirePortalInstitution(actor, "view-portal-users");
        return userRepository.findAllByPortalInstitutionIdOrderByFullNameAsc(instId).stream()
                .map(u -> new PortalUserDto(u.getId(), u.getFullName(), u.getEmail(),
                        u.getRoleKey(), u.getJobTitle(), u.isActive()))
                .toList();
    }

    @Transactional
    public PortalUserDto createUser(
            AuthenticatedActor actor,
            CreatePortalUserRequest req
    ) {
        UUID instId = requirePortalInstitution(actor, "manage-portal-users");
        if (actor.role() != RoleKey.INSTITUTION_ADMINISTRATOR) {
            throw new ForbiddenActionException("manage-portal-users", actor.role().getKey(),
                    "Only Institution Administrators can provision portal users");
        }
        RoleKey targetRole = RoleKey.findByKey(req.roleKey())
                .orElseThrow(() -> new BadRequestException("Unknown role key: " + req.roleKey()));
        if (!targetRole.isInstitutionRole()) {
            throw new BadRequestException("Portal administrators can only assign institution portal roles");
        }
        if (userRepository.findByEmailIgnoreCase(req.email().trim()).isPresent()) {
            throw new ConflictException("User email already exists: " + req.email());
        }
        InstitutionEntity inst = institutionRepository.findById(instId)
                .orElseThrow(() -> new ResourceNotFoundException("Institution not found: " + instId));

        AppUserEntity user = new AppUserEntity();
        user.setStaffId("PRT-" + UUID.randomUUID().toString().substring(0, 6).toUpperCase());
        user.setEmail(req.email().trim().toLowerCase());
        user.setFullName(req.fullName().trim());
        String[] parts = user.getFullName().split("\\s+");
        String initials = parts.length >= 2
                ? ("" + parts[0].charAt(0) + parts[parts.length - 1].charAt(0)).toUpperCase()
                : user.getFullName().substring(0, Math.min(2, user.getFullName().length())).toUpperCase();
        user.setInitials(initials);
        user.setRoleKey(targetRole.getKey());
        user.setJobTitle(req.jobTitle().trim());
        String rawPassword = TemporaryPasswords.generate();
        user.setPasswordHash(passwordEncoder.encode(rawPassword));
        user.setMustChangePassword(true);
        user.setPortalInstitutionId(inst.getId());
        user.setPortalInstitutionCode(inst.getCode());
        user.setPortalInstitutionName(inst.getTradingName());
        user.setActive(true);
        user.setMfaEnabled(true);
        user.setMfaVerified(false);
        user.setMfaSecret(totpService.generateSecret());

        AppUserEntity saved = userRepository.save(user);
        emailNotificationService.sendWelcomeEmail(saved, rawPassword);
        auditService.record(actor, "PORTAL_USER_CREATED", "AppUser", saved.getId().toString(),
                saved.getEmail() + " (" + saved.getRoleKey() + ")");
        return new PortalUserDto(saved.getId(), saved.getFullName(), saved.getEmail(),
                saved.getRoleKey(), saved.getJobTitle(), saved.isActive());
    }
}
