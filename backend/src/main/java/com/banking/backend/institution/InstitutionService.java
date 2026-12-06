package com.banking.backend.institution;

import com.banking.backend.common.security.Workflow;
import com.banking.backend.common.security.SupervisoryAction;
import com.banking.backend.admin.AuditService;
import com.banking.backend.auth.AuthenticatedActor;
import com.banking.backend.common.exception.ConflictException;
import com.banking.backend.common.exception.ResourceNotFoundException;
import com.banking.backend.institution.dto.InstitutionDtos.AssignTeamRequest;
import com.banking.backend.institution.dto.InstitutionDtos.ContactPersonDto;
import com.banking.backend.institution.dto.InstitutionDtos.CreateInstitutionRequest;
import com.banking.backend.institution.dto.InstitutionDtos.DatesDto;
import com.banking.backend.institution.dto.InstitutionDtos.InstitutionDto;
import com.banking.backend.institution.dto.InstitutionDtos.LogoDto;
import com.banking.backend.institution.dto.InstitutionDtos.SupervisoryDto;
import jakarta.persistence.criteria.Predicate;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

@Service
public class InstitutionService {

    private final InstitutionRepository repository;
    private final AuditService auditService;

    public InstitutionService(InstitutionRepository repository, AuditService auditService) {
        this.repository = repository;
        this.auditService = auditService;
    }

    public List<InstitutionDto> list(
            AuthenticatedActor actor,
            String search,
            String category,
            String licenceStatus,
            String riskRating,
            UUID jurisdictionId
    ) {
        actor.requireRegulator("view-institutions");
        Specification<InstitutionEntity> spec = (root, query, cb) -> {
            List<Predicate> preds = new ArrayList<>();
            if (search != null && !search.isBlank()) {
                String pattern = "%" + search.trim().toLowerCase() + "%";
                preds.add(cb.or(
                        cb.like(cb.lower(root.get("legalName")), pattern),
                        cb.like(cb.lower(root.get("tradingName")), pattern),
                        cb.like(cb.lower(root.get("code")), pattern),
                        cb.like(cb.lower(root.get("licenceNumber")), pattern)
                ));
            }
            if (category != null && !category.isBlank()) {
                preds.add(cb.equal(root.get("category"), category.trim()));
            }
            if (licenceStatus != null && !licenceStatus.isBlank()) {
                preds.add(cb.equal(root.get("licenceStatus"), licenceStatus.trim()));
            }
            if (riskRating != null && !riskRating.isBlank()) {
                List<String> ratings = List.of(riskRating.split(",")).stream().map(String::trim).toList();
                preds.add(root.get("riskRating").in(ratings));
            }
            if (jurisdictionId != null) {
                preds.add(cb.equal(root.get("jurisdictionId"), jurisdictionId));
            }
            return cb.and(preds.toArray(Predicate[]::new));
        };
        return repository.findAll(spec, Sort.by(Sort.Direction.ASC, "tradingName"))
                .stream()
                .map(this::toDto)
                .toList();
    }

    public InstitutionDto getById(AuthenticatedActor actor, UUID id) {
        actor.requireRegulator("view-institution");
        return repository.findById(id)
                .map(this::toDto)
                .orElseThrow(() -> new ResourceNotFoundException("Institution not found: " + id));
    }

    @Transactional
    public InstitutionDto create(AuthenticatedActor actor, CreateInstitutionRequest req) {
        SupervisoryAction.CREATE_INSTITUTION.require(actor);
        if (repository.existsByCodeIgnoreCase(req.code().trim())) {
            throw new ConflictException("Institution code already exists: " + req.code());
        }

        InstitutionEntity e = new InstitutionEntity();
        e.setCode(req.code().trim().toUpperCase());
        e.setLegalName(req.legalName().trim());
        e.setTradingName(req.tradingName().trim());
        e.setRegistrationNumber(req.registrationNumber().trim());
        e.setLicenceNumber(req.licenceNumber().trim());
        e.setLicenceType(req.licenceType().trim());
        e.setLicenceStatus("Active");
        e.setCategory(req.category().trim());
        e.setLegalForm(req.legalForm().trim());
        e.setOwnershipType(req.ownershipType().trim());
        e.setJurisdictionId(req.jurisdictionId());
        e.setCurrency(req.currency().trim().toUpperCase());
        e.setRegion(req.region().trim());
        e.setCountry(req.country().trim());
        e.setIncorporationDate(LocalDate.parse(req.incorporationDate()));
        e.setLicenceIssueDate(LocalDate.parse(req.licenceIssueDate()));
        e.setCommencementDate(LocalDate.parse(req.commencementDate()));
        e.setRegisteredAddress(req.registeredAddress().trim());
        e.setWebsite(req.website().trim());
        e.setOfficialContactName(req.officialContactName().trim());
        e.setOfficialContactEmail(req.officialContactEmail().trim());
        e.setOfficialContactPhone(req.officialContactPhone().trim());
        e.setLiaisonName(req.officialContactName().trim());
        e.setLiaisonEmail(req.officialContactEmail().trim());
        e.setLiaisonPhone(req.officialContactPhone().trim());
        e.setSupervisoryDepartment("Banking Supervision Department");
        e.setSupervisoryPortfolio(req.category().trim());
        e.setLeadSupervisorName("Unassigned");
        e.setTeamName("Unassigned");
        e.setRiskRating("Medium");
        e.setSupervisoryRating(2);
        e.setPortfolioStatus("Under Review");
        e.setStatus("Active");
        e.setTotalAssetsMM(new BigDecimal(req.totalAssetsMM().trim()));

        InstitutionEntity saved = repository.save(e);
        auditService.record(actor, "INSTITUTION_CREATED", "Institution", saved.getId().toString(),
                "Registered " + saved.getTradingName() + " (" + saved.getCode() + ")");
        return toDto(saved);
    }

    @Transactional
    public InstitutionDto assignTeam(AuthenticatedActor actor, UUID id, AssignTeamRequest req) {
        SupervisoryAction.ASSIGN_TEAM.require(actor);
        InstitutionEntity e = repository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Institution not found: " + id));
        e.setTeamId(req.teamId());
        e.setTeamName(req.teamName().trim());
        e.setLeadSupervisorId(req.leadSupervisorId());
        e.setLeadSupervisorName(req.leadSupervisorName().trim());
        InstitutionEntity saved = repository.save(e);
        auditService.record(actor, "INSTITUTION_TEAM_ASSIGNED", "Institution", saved.getId().toString(),
                "Assigned " + saved.getCode() + " to " + saved.getTeamName());
        return toDto(saved);
    }

    private InstitutionDto toDto(InstitutionEntity e) {
        LogoDto logo = e.getLogoMonogram() != null
                ? new LogoDto(e.getLogoBg(), e.getLogoFg(), e.getLogoAccent(), e.getLogoMonogram())
                : null;
        return new InstitutionDto(
                e.getId(), e.getCode(), e.getLegalName(), e.getTradingName(),
                e.getRegistrationNumber(), e.getLicenceNumber(), e.getLicenceType(), e.getLicenceStatus(),
                e.getCategory(), e.getLegalForm(), e.getOwnershipType(), e.getJurisdictionId(),
                e.getCurrency(), e.getRegion(), e.getCountry(),
                new DatesDto(
                        e.getIncorporationDate().toString(),
                        e.getLicenceIssueDate().toString(),
                        e.getCommencementDate().toString()
                ),
                e.getRegisteredAddress(), e.getWebsite(),
                new ContactPersonDto(e.getOfficialContactName(), e.getOfficialContactEmail(), e.getOfficialContactPhone()),
                new ContactPersonDto(e.getLiaisonName(), e.getLiaisonEmail(), e.getLiaisonPhone()),
                new SupervisoryDto(
                        e.getSupervisoryDepartment(), e.getSupervisoryPortfolio(),
                        e.getLeadSupervisorId(), e.getLeadSupervisorName(), e.getTeamId(), e.getTeamName()
                ),
                e.getRiskRating(), e.getSupervisoryRating(), e.getPortfolioStatus(), e.getStatus(),
                e.getLastExaminationDate() != null ? e.getLastExaminationDate().toString() : null,
                e.getOpenFindingsCount(), e.getBranchCount(), e.getTotalAssetsMM().toPlainString(),
                e.isOnWatchlist(), e.getNotes(), logo, e.getCreatedAt(), e.getUpdatedAt()
        );
    }
}
