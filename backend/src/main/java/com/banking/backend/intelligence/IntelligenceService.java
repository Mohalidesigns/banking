package com.banking.backend.intelligence;

import com.banking.backend.common.security.Workflow;
import com.banking.backend.common.security.SupervisoryAction;
import com.banking.backend.admin.AuditService;
import com.banking.backend.auth.AuthenticatedActor;
import com.banking.backend.common.exception.ResourceNotFoundException;
import com.banking.backend.enforcement.WatchlistEntryRepository;
import com.banking.backend.institution.InstitutionEntity;
import com.banking.backend.institution.InstitutionRepository;
import com.banking.backend.surveillance.EarlyWarningAlertRepository;
import jakarta.validation.constraints.NotBlank;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class IntelligenceService {

    private final ExaminationProgrammeRepository programmeRepository;
    private final SupervisoryReportRepository reportRepository;

    private final InstitutionRepository institutionRepository;
    private final WatchlistEntryRepository watchlistRepository;

    private final EarlyWarningAlertRepository alertRepository;
    private final AuditService auditService;

    public IntelligenceService(
            ExaminationProgrammeRepository programmeRepository,
            SupervisoryReportRepository reportRepository,
            InstitutionRepository institutionRepository,
            WatchlistEntryRepository watchlistRepository,
            EarlyWarningAlertRepository alertRepository,
            AuditService auditService
    ) {
        this.programmeRepository = programmeRepository;
        this.reportRepository = reportRepository;
        this.institutionRepository = institutionRepository;
        this.watchlistRepository = watchlistRepository;
        this.alertRepository = alertRepository;
        this.auditService = auditService;
    }

    public record PeerBenchmarkRow(
            UUID institutionId,
            String code,
            String tradingName,
            String category,
            String riskRating,
            BigDecimal totalAssetsMM,
            int openFindingsCount
    ) {}

    public record SystemicRiskSummary(
            long totalInstitutions,
            long criticalOrHighRiskCount,
            long activeWatchlistCount,
            long openEarlyWarningsCount,
            Map<String, Long> riskDistribution
    ) {}

    public record CreateReportRequest(
            @NotBlank String title,
            @NotBlank String reportType,
            @NotBlank String periodLabel,
            @NotBlank String summary
    ) {}

    @Transactional(readOnly = true)
    public List<ExaminationProgrammeEntity> listProgrammes(AuthenticatedActor actor) {
        actor.requireRegulator("view-examination-library");
        return programmeRepository.findAllByOrderByCodeAsc();
    }

    @Transactional(readOnly = true)
    public List<PeerBenchmarkRow> peerBenchmarking(AuthenticatedActor actor) {
        actor.requireRegulator("view-peer-benchmarking");
        return institutionRepository.findAll().stream()
                .map(i -> new PeerBenchmarkRow(
                        i.getId(),
                        i.getCode(),
                        i.getTradingName(),
                        i.getCategory(),
                        i.getRiskRating(),
                        i.getTotalAssetsMM(),
                        i.getOpenFindingsCount()
                ))
                .toList();
    }

    @Transactional(readOnly = true)
    public SystemicRiskSummary systemicRisk(AuthenticatedActor actor) {
        actor.requireRegulator("view-systemic-risk");
        List<InstitutionEntity> institutions = institutionRepository.findAll();
        long criticalOrHigh = institutions.stream()
                .filter(i -> "Critical".equalsIgnoreCase(i.getRiskRating())
                        || "High".equalsIgnoreCase(i.getRiskRating()))
                .count();
        long activeWatchlist = watchlistRepository.countByActiveTrue();
        long openAlerts = alertRepository.findAllByOrderByReferenceDesc().stream()
                .filter(a -> !"Acknowledged".equalsIgnoreCase(a.getStatus()))
                .count();
        Map<String, Long> dist = Map.of(
                "Critical", institutions.stream().filter(i -> "Critical".equalsIgnoreCase(i.getRiskRating())).count(),
                "High", institutions.stream().filter(i -> "High".equalsIgnoreCase(i.getRiskRating())).count(),
                "Medium", institutions.stream().filter(i -> "Medium".equalsIgnoreCase(i.getRiskRating())).count(),
                "Low", institutions.stream().filter(i -> "Low".equalsIgnoreCase(i.getRiskRating())).count()
        );
        return new SystemicRiskSummary(institutions.size(), criticalOrHigh, activeWatchlist, openAlerts, dist);
    }

    @Transactional(readOnly = true)
    public List<SupervisoryReportEntity> listReports(AuthenticatedActor actor) {
        actor.requireRegulator("view-supervisory-reports");
        return reportRepository.findAllByOrderByReferenceDesc();
    }

    @Transactional
    public SupervisoryReportEntity createReport(
            AuthenticatedActor actor,
            CreateReportRequest req
    ) {
        SupervisoryAction.MANAGE_REPORTS.require(actor);
        SupervisoryReportEntity r = new SupervisoryReportEntity();
        r.setReference("RPT-2026-" + String.format("%03d", reportRepository.count() + 10));
        r.setTitle(req.title().trim());
        r.setReportType(req.reportType().trim());
        r.setPeriodLabel(req.periodLabel().trim());
        r.setStatus("Draft");
        r.setAuthorName(actor.fullName());
        r.setSummary(req.summary().trim());

        SupervisoryReportEntity saved = reportRepository.save(r);
        auditService.record(actor, "SUPERVISORY_REPORT_CREATED", "SupervisoryReport",
                saved.getId().toString(), saved.getReference());
        return saved;
    }

    @Transactional
    public SupervisoryReportEntity publishReport(
            AuthenticatedActor actor,
            UUID id
    ) {
        SupervisoryAction.APPROVE_REPORTS.require(actor);
        SupervisoryReportEntity r = reportRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Supervisory report not found: " + id));
        Workflow.requireStatus("Supervisory report", r.getReference(), r.getStatus(), "Draft", "In Review");
        Workflow.requireDifferentActor(actor, r.getCreatedBy(), "publish-supervisory-report");
        r.setStatus("Published");
        r.setPublishedAt(Instant.now());
        SupervisoryReportEntity saved = reportRepository.save(r);
        auditService.record(actor, "SUPERVISORY_REPORT_PUBLISHED", "SupervisoryReport",
                saved.getId().toString(), saved.getReference());
        return saved;
    }
}
