package com.banking.backend.enforcement;

import com.banking.backend.common.reference.ReferenceGenerator;
import com.banking.backend.common.reference.ReferenceGenerator.Ref;
import com.banking.backend.common.security.Workflow;
import com.banking.backend.common.security.SupervisoryAction;
import com.banking.backend.admin.AuditService;
import com.banking.backend.auth.AuthenticatedActor;
import com.banking.backend.auth.RoleKey;
import com.banking.backend.common.exception.ForbiddenActionException;
import com.banking.backend.common.exception.ResourceNotFoundException;
import com.banking.backend.institution.InstitutionEntity;
import com.banking.backend.institution.InstitutionRepository;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class EnforcementService {

    private final ReferenceGenerator references;
    static final String[] CASE_STATUSES = {"Open", "Under Review", "Investigation", "Escalated", "Under Approval",
            "Action Taken", "Monitoring", "Closed"};

    private static final Set<String> PORTAL_VISIBLE_DIRECTIVE_STATUSES = Set.of(
            "Issued", "Acknowledged", "Responded", "Complied", "Closed"
    );

    private final EnforcementCaseRepository caseRepository;
    private final DirectiveRepository directiveRepository;

    private final SanctionPenaltyRepository sanctionRepository;
    private final WatchlistEntryRepository watchlistRepository;

    private final InstitutionRepository institutionRepository;
    private final AuditService auditService;

    public EnforcementService(
            EnforcementCaseRepository caseRepository,
            DirectiveRepository directiveRepository,
            SanctionPenaltyRepository sanctionRepository,
            WatchlistEntryRepository watchlistRepository,
            InstitutionRepository institutionRepository,
            AuditService auditService,
            ReferenceGenerator references
    ) {
        this.references = references;
        this.caseRepository = caseRepository;
        this.directiveRepository = directiveRepository;
        this.sanctionRepository = sanctionRepository;
        this.watchlistRepository = watchlistRepository;
        this.institutionRepository = institutionRepository;
        this.auditService = auditService;
    }

    public record CreateCaseRequest(
            @NotNull UUID institutionId,
            @NotBlank String title,
            @NotBlank String severity,
            @NotBlank String summary,
            String linkedDirectiveRef,
            String linkedFindingRef
    ) {}

    public record UpdateStatusRequest(@NotBlank String status) {}

    public record CreateDirectiveRequest(
            @NotNull UUID institutionId,
            @NotBlank String title,
            @NotBlank String directiveType,
            @NotBlank String severity,
            @NotBlank String summary,
            @NotBlank String citations,
            @NotBlank String requiredActions,
            LocalDate responseDeadline
    ) {}

    public record DirectiveResponseRequest(@NotBlank String position, @NotBlank String statement) {}

    public record CreateSanctionRequest(
            @NotNull UUID institutionId,
            @NotBlank String category,
            @NotBlank String title,
            @NotNull @jakarta.validation.constraints.Positive BigDecimal amountNgn,
            @NotBlank String rationale
    ) {}

    public record AppealSanctionRequest(@NotBlank String note) {}

    public record AddWatchlistRequest(
            @NotNull UUID institutionId,
            @NotBlank String tier,
            @NotBlank String reason,
            @NotNull LocalDate reviewDate
    ) {}

    // --- Cases ---
    @Transactional(readOnly = true)
    public List<EnforcementCaseEntity> listCases(AuthenticatedActor actor) {
        actor.requireRegulator("view-enforcement-cases");
        return caseRepository.findAllByOrderByReferenceDesc();
    }

    @Transactional
    public EnforcementCaseEntity createCase(
            AuthenticatedActor actor,
            CreateCaseRequest req
    ) {
        SupervisoryAction.MANAGE_ENFORCEMENT.require(actor);
        InstitutionEntity inst = institutionRepository.findById(req.institutionId())
                .orElseThrow(() -> new ResourceNotFoundException("Institution not found: " + req.institutionId()));

        EnforcementCaseEntity entity = new EnforcementCaseEntity();
        entity.setReference(references.next(Ref.ENFORCEMENT_CASE));
        entity.setInstitutionId(inst.getId());
        entity.setInstitutionName(inst.getTradingName());
        entity.setTitle(req.title().trim());
        entity.setSeverity(req.severity().trim());
        entity.setStatus("Open");
        entity.setLeadOfficerName(actor.fullName());
        entity.setLinkedDirectiveRef(req.linkedDirectiveRef());
        entity.setLinkedFindingRef(req.linkedFindingRef());
        entity.setSummary(req.summary().trim());

        EnforcementCaseEntity saved = caseRepository.save(entity);
        auditService.record(actor, "ENFORCEMENT_CASE_CREATED", "EnforcementCase", saved.getId().toString(),
                saved.getReference());
        return saved;
    }

    @Transactional
    public EnforcementCaseEntity updateCaseStatus(
            AuthenticatedActor actor,
            UUID id,
            UpdateStatusRequest req
    ) {
        SupervisoryAction.MANAGE_ENFORCEMENT.require(actor);
        EnforcementCaseEntity entity = caseRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Enforcement case not found: " + id));
        entity.setStatus(Workflow.requireOneOf("status", req.status(), CASE_STATUSES));
        EnforcementCaseEntity saved = caseRepository.save(entity);
        auditService.record(actor, "ENFORCEMENT_CASE_STATUS", "EnforcementCase", saved.getId().toString(),
                saved.getReference() + " -> " + saved.getStatus());
        return saved;
    }

    // --- Directives ---
    @Transactional(readOnly = true)
    public List<DirectiveEntity> listDirectives(AuthenticatedActor actor) {
        if (actor.isInstitutionRole()) {
            return directiveRepository.findAllByInstitutionIdAndStatusInOrderByReferenceDesc(
                    actor.portalInstitutionId(), PORTAL_VISIBLE_DIRECTIVE_STATUSES);
        }
        return directiveRepository.findAllByOrderByReferenceDesc();
    }

    @Transactional(readOnly = true)
    public DirectiveEntity getDirective(
            AuthenticatedActor actor,
            UUID id
    ) {
        DirectiveEntity directive = directiveRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Directive not found: " + id));
        if (actor.isInstitutionRole()) {
            if (!directive.getInstitutionId().equals(actor.portalInstitutionId())
                    || !PORTAL_VISIBLE_DIRECTIVE_STATUSES.contains(directive.getStatus())) {
                throw new ForbiddenActionException("view-directive", actor.role().getKey(),
                        "Not permitted to view this directive");
            }
        }
        return directive;
    }

    @Transactional
    public DirectiveEntity createDirective(
            AuthenticatedActor actor,
            CreateDirectiveRequest req
    ) {
        SupervisoryAction.MANAGE_ENFORCEMENT.require(actor);
        InstitutionEntity inst = institutionRepository.findById(req.institutionId())
                .orElseThrow(() -> new ResourceNotFoundException("Institution not found: " + req.institutionId()));

        DirectiveEntity d = new DirectiveEntity();
        d.setReference(references.next(Ref.DIRECTIVE));
        d.setInstitutionId(inst.getId());
        d.setInstitutionName(inst.getTradingName());
        d.setTitle(req.title().trim());
        d.setDirectiveType(req.directiveType().trim());
        d.setStatus("Draft");
        d.setSeverity(req.severity().trim());
        d.setSummary(req.summary().trim());
        d.setCitations(req.citations().trim());
        d.setRequiredActions(req.requiredActions().trim());
        d.setResponseDeadline(req.responseDeadline());

        DirectiveEntity saved = directiveRepository.save(d);
        auditService.record(actor, "DIRECTIVE_CREATED", "Directive", saved.getId().toString(), saved.getReference());
        return saved;
    }

    @Transactional
    public DirectiveEntity submitDirective(
            AuthenticatedActor actor,
            UUID id
    ) {
        SupervisoryAction.MANAGE_ENFORCEMENT.require(actor);
        DirectiveEntity d = directiveRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Directive not found: " + id));
        Workflow.requireStatus("Directive", d.getReference(), d.getStatus(), "Draft");
        d.setStatus("Under Approval");
        DirectiveEntity saved = directiveRepository.save(d);
        auditService.record(actor, "DIRECTIVE_SUBMITTED", "Directive", saved.getId().toString(), saved.getReference());
        return saved;
    }

    @Transactional
    public DirectiveEntity approveAndIssueDirective(
            AuthenticatedActor actor,
            UUID id
    ) {
        SupervisoryAction.APPROVE_ENFORCEMENT.require(actor);
        DirectiveEntity d = directiveRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Directive not found: " + id));
        Workflow.requireStatus("Directive", d.getReference(), d.getStatus(), "Under Approval");
        Workflow.requireDifferentActor(actor, d.getCreatedBy(), "approve-issue-directive");
        d.setStatus("Issued");
        d.setIssueDate(LocalDate.now());
        d.setIssuedByName(actor.fullName());
        DirectiveEntity saved = directiveRepository.save(d);
        auditService.record(actor, "DIRECTIVE_ISSUED", "Directive", saved.getId().toString(), saved.getReference());
        return saved;
    }

    @Transactional
    public DirectiveEntity acknowledgeDirective(
            AuthenticatedActor actor,
            UUID id
    ) {
        DirectiveEntity d = directiveRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Directive not found: " + id));
        if (!actor.isInstitutionRole() || actor.role() == RoleKey.INSTITUTION_VIEWER
                || !d.getInstitutionId().equals(actor.portalInstitutionId())) {
            throw new ForbiddenActionException("acknowledge-communication", actor.role().getKey(),
                    "Only the addressed institution can acknowledge this directive");
        }
        Workflow.requireStatus("Directive", d.getReference(), d.getStatus(), "Issued");
        d.setStatus("Acknowledged");
        d.setAcknowledgedAt(Instant.now());
        d.setAcknowledgedByName(actor.fullName());
        DirectiveEntity saved = directiveRepository.save(d);
        auditService.record(actor, "DIRECTIVE_ACKNOWLEDGED", "Directive", saved.getId().toString(), saved.getReference());
        return saved;
    }

    @Transactional
    public DirectiveEntity respondToDirective(
            AuthenticatedActor actor,
            UUID id,
            DirectiveResponseRequest req
    ) {
        DirectiveEntity d = directiveRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Directive not found: " + id));
        if (!actor.isInstitutionRole() || actor.role() == RoleKey.INSTITUTION_VIEWER
                || !d.getInstitutionId().equals(actor.portalInstitutionId())) {
            throw new ForbiddenActionException("respond-enforcement", actor.role().getKey(),
                    "Only the addressed institution can respond to this directive");
        }
        Workflow.requireStatus("Directive", d.getReference(), d.getStatus(), "Issued", "Acknowledged");
        d.setStatus("Responded");
        d.setInstitutionRespPosition(req.position().trim());
        d.setInstitutionRespText(req.statement().trim());
        d.setRespondedAt(Instant.now());
        DirectiveEntity saved = directiveRepository.save(d);
        auditService.record(actor, "DIRECTIVE_RESPONDED", "Directive", saved.getId().toString(),
                saved.getReference() + " (" + saved.getInstitutionRespPosition() + ")");
        return saved;
    }

    // --- Sanctions ---
    @Transactional(readOnly = true)
    public List<SanctionPenaltyEntity> listSanctions(AuthenticatedActor actor) {
        actor.requireRegulator("view-sanctions");
        return sanctionRepository.findAllByOrderByReferenceDesc();
    }

    @Transactional
    public SanctionPenaltyEntity createSanction(
            AuthenticatedActor actor,
            CreateSanctionRequest req
    ) {
        SupervisoryAction.MANAGE_ENFORCEMENT.require(actor);
        InstitutionEntity inst = institutionRepository.findById(req.institutionId())
                .orElseThrow(() -> new ResourceNotFoundException("Institution not found: " + req.institutionId()));

        SanctionPenaltyEntity s = new SanctionPenaltyEntity();
        s.setReference(references.next(Ref.SANCTION));
        s.setInstitutionId(inst.getId());
        s.setInstitutionName(inst.getTradingName());
        s.setCategory(req.category().trim());
        s.setTitle(req.title().trim());
        s.setAmountNgn(req.amountNgn());
        s.setStatus("Proposed");
        s.setRationale(req.rationale().trim());

        SanctionPenaltyEntity saved = sanctionRepository.save(s);
        auditService.record(actor, "SANCTION_PROPOSED", "SanctionPenalty", saved.getId().toString(), saved.getReference());
        return saved;
    }

    @Transactional
    public SanctionPenaltyEntity imposeSanction(
            AuthenticatedActor actor,
            UUID id
    ) {
        SupervisoryAction.APPROVE_ENFORCEMENT.require(actor);
        SanctionPenaltyEntity s = sanctionRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Sanction not found: " + id));
        Workflow.requireStatus("Sanction", s.getReference(), s.getStatus(), "Proposed");
        Workflow.requireDifferentActor(actor, s.getCreatedBy(), "impose-sanction");
        s.setStatus("Imposed");
        s.setImposedAt(Instant.now());
        s.setImposedByName(actor.fullName());
        SanctionPenaltyEntity saved = sanctionRepository.save(s);
        auditService.record(actor, "SANCTION_IMPOSED", "SanctionPenalty", saved.getId().toString(), saved.getReference());
        return saved;
    }

    @Transactional
    public SanctionPenaltyEntity appealSanction(
            AuthenticatedActor actor,
            UUID id,
            AppealSanctionRequest req
    ) {
        SupervisoryAction.MANAGE_ENFORCEMENT.require(actor);
        SanctionPenaltyEntity s = sanctionRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Sanction not found: " + id));
        Workflow.requireStatus("Sanction", s.getReference(), s.getStatus(), "Imposed");
        s.setStatus("Appealed");
        s.setAppealNote(req.note().trim());
        SanctionPenaltyEntity saved = sanctionRepository.save(s);
        auditService.record(actor, "SANCTION_APPEALED", "SanctionPenalty", saved.getId().toString(), saved.getReference());
        return saved;
    }

    @Transactional
    public SanctionPenaltyEntity liftSanction(
            AuthenticatedActor actor,
            UUID id
    ) {
        SupervisoryAction.APPROVE_ENFORCEMENT.require(actor);
        SanctionPenaltyEntity s = sanctionRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Sanction not found: " + id));
        Workflow.requireStatus("Sanction", s.getReference(), s.getStatus(), "Imposed", "Appealed");
        s.setStatus("Lifted");
        s.setLiftedAt(Instant.now());
        SanctionPenaltyEntity saved = sanctionRepository.save(s);
        auditService.record(actor, "SANCTION_LIFTED", "SanctionPenalty", saved.getId().toString(), saved.getReference());
        return saved;
    }

    // --- Watchlist ---
    @Transactional(readOnly = true)
    public List<WatchlistEntryEntity> listWatchlist(AuthenticatedActor actor) {
        actor.requireRegulator("view-watchlist");
        return watchlistRepository.findAllByActiveTrueOrderByReviewDateAsc();
    }

    @Transactional
    public WatchlistEntryEntity addToWatchlist(
            AuthenticatedActor actor,
            AddWatchlistRequest req
    ) {
        SupervisoryAction.MANAGE_ENFORCEMENT.require(actor);
        InstitutionEntity inst = institutionRepository.findById(req.institutionId())
                .orElseThrow(() -> new ResourceNotFoundException("Institution not found: " + req.institutionId()));

        WatchlistEntryEntity w = new WatchlistEntryEntity();
        w.setInstitutionId(inst.getId());
        w.setInstitutionName(inst.getTradingName());
        w.setTier(req.tier().trim());
        w.setReason(req.reason().trim());
        w.setAddedByName(actor.fullName());
        w.setActive(true);
        w.setReviewDate(req.reviewDate());

        WatchlistEntryEntity saved = watchlistRepository.save(w);
        auditService.record(actor, "WATCHLIST_ADDED", "WatchlistEntry", saved.getId().toString(),
                saved.getInstitutionName() + " (" + saved.getTier() + ")");
        return saved;
    }

    @Transactional
    public WatchlistEntryEntity removeFromWatchlist(
            AuthenticatedActor actor,
            UUID id
    ) {
        SupervisoryAction.MANAGE_ENFORCEMENT.require(actor);
        WatchlistEntryEntity w = watchlistRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Watchlist entry not found: " + id));
        w.setActive(false);
        WatchlistEntryEntity saved = watchlistRepository.save(w);
        auditService.record(actor, "WATCHLIST_REMOVED", "WatchlistEntry", saved.getId().toString(),
                saved.getInstitutionName());
        return saved;
    }
}
