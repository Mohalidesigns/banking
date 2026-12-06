package com.banking.backend.prudential;

import com.banking.backend.common.reference.ReferenceGenerator;
import com.banking.backend.common.reference.ReferenceGenerator.Ref;
import com.banking.backend.common.security.Workflow;
import com.banking.backend.common.security.SupervisoryAction;
import com.banking.backend.admin.AuditService;
import com.banking.backend.auth.AuthenticatedActor;
import com.banking.backend.common.exception.ResourceNotFoundException;
import com.banking.backend.institution.InstitutionEntity;
import com.banking.backend.institution.InstitutionRepository;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class PrudentialService {

    private final ReferenceGenerator references;
    private final PrudentialIndicatorRepository indicatorRepository;
    private final StressTestRunRepository stressTestRepository;

    private final InstitutionRepository institutionRepository;
    private final AuditService auditService;

    public PrudentialService(
            PrudentialIndicatorRepository indicatorRepository,
            StressTestRunRepository stressTestRepository,
            InstitutionRepository institutionRepository,
            AuditService auditService,
            ReferenceGenerator references
    ) {
        this.references = references;
        this.indicatorRepository = indicatorRepository;
        this.stressTestRepository = stressTestRepository;
        this.institutionRepository = institutionRepository;
        this.auditService = auditService;
    }

    public record UpdateThresholdsRequest(
            @NotNull BigDecimal amberThreshold,
            @NotNull BigDecimal redThreshold,
            @NotBlank String ruleVersion
    ) {}

    public record CreateStressTestRequest(
            @NotBlank String scenarioName,
            @NotNull UUID institutionId,
            @NotNull BigDecimal baselineCar,
            @NotNull BigDecimal stressedCar,
            @NotNull BigDecimal baselineLcr,
            @NotNull BigDecimal stressedLcr
    ) {}

    public record ReviewStressTestRequest(@NotBlank String decision) {}

    @Transactional(readOnly = true)
    public List<PrudentialIndicatorEntity> listIndicators(AuthenticatedActor actor) {
        actor.requireRegulator("view-prudential-indicators");
        return indicatorRepository.findAllByOrderByCodeAsc();
    }

    @Transactional
    public PrudentialIndicatorEntity updateThresholds(
            AuthenticatedActor actor,
            UUID id,
            UpdateThresholdsRequest req
    ) {
        SupervisoryAction.MANAGE_THRESHOLDS.require(actor);
        PrudentialIndicatorEntity indicator = indicatorRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Prudential indicator not found: " + id));
        String previous = "amber=" + indicator.getAmberThreshold() + ", red=" + indicator.getRedThreshold()
                + ", version=" + indicator.getRuleVersion();
        indicator.setAmberThreshold(req.amberThreshold());
        indicator.setRedThreshold(req.redThreshold());
        indicator.setRuleVersion(req.ruleVersion().trim());
        indicator.setUpdatedAt(Instant.now());
        PrudentialIndicatorEntity saved = indicatorRepository.save(indicator);
        auditService.record(actor, "PRUDENTIAL_THRESHOLD_UPDATED", "PrudentialIndicator",
                saved.getId().toString(), saved.getCode() + " " + saved.getRuleVersion()
                        + " (was " + previous + "; now amber=" + saved.getAmberThreshold()
                        + ", red=" + saved.getRedThreshold() + ")");
        return saved;
    }

    @Transactional(readOnly = true)
    public List<StressTestRunEntity> listStressTests(AuthenticatedActor actor) {
        actor.requireRegulator("view-stress-tests");
        return stressTestRepository.findAllByOrderByReferenceDesc();
    }

    @Transactional
    public StressTestRunEntity createStressTest(
            AuthenticatedActor actor,
            CreateStressTestRequest req
    ) {
        SupervisoryAction.RUN_STRESS_TEST.require(actor);
        InstitutionEntity inst = institutionRepository.findById(req.institutionId())
                .orElseThrow(() -> new ResourceNotFoundException("Institution not found: " + req.institutionId()));

        StressTestRunEntity run = new StressTestRunEntity();
        run.setReference(references.next(Ref.STRESS_TEST));
        run.setScenarioName(req.scenarioName().trim());
        run.setInstitutionId(inst.getId());
        run.setInstitutionName(inst.getTradingName());
        run.setStatus("In Review");
        run.setBaselineCar(req.baselineCar());
        run.setStressedCar(req.stressedCar());
        run.setBaselineLcr(req.baselineLcr());
        run.setStressedLcr(req.stressedLcr());
        run.setRunByName(actor.fullName());

        StressTestRunEntity saved = stressTestRepository.save(run);
        auditService.record(actor, "STRESS_TEST_RUN", "StressTestRun", saved.getId().toString(),
                saved.getReference() + " for " + saved.getInstitutionName());
        return saved;
    }

    @Transactional
    public StressTestRunEntity reviewStressTest(
            AuthenticatedActor actor,
            UUID id,
            ReviewStressTestRequest req
    ) {
        SupervisoryAction.APPROVE_PRUDENTIAL.require(actor);
        StressTestRunEntity run = stressTestRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Stress test run not found: " + id));
        Workflow.requireStatus("Stress test run", run.getReference(), run.getStatus(), "In Review");
        Workflow.requireDifferentActor(actor, run.getCreatedBy(), "review-stress-test");
        run.setStatus(Workflow.requireOneOf("decision", req.decision(), "Approved", "Rejected", "Returned"));
        run.setReviewedByName(actor.fullName());
        StressTestRunEntity saved = stressTestRepository.save(run);
        auditService.record(actor, "STRESS_TEST_REVIEWED", "StressTestRun", saved.getId().toString(),
                saved.getReference() + " -> " + saved.getStatus());
        return saved;
    }
}
