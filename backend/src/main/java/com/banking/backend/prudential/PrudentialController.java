package com.banking.backend.prudential;

import com.banking.backend.admin.AuditService;
import com.banking.backend.auth.AuthenticatedActor;
import com.banking.backend.auth.RoleKey;
import com.banking.backend.common.exception.ForbiddenActionException;
import com.banking.backend.common.exception.ResourceNotFoundException;
import com.banking.backend.institution.InstitutionEntity;
import com.banking.backend.institution.InstitutionRepository;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Set;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/prudential")
public class PrudentialController {

    private static final Set<RoleKey> THRESHOLD_EDIT_ROLES = Set.of(
            RoleKey.SYSTEM_ADMINISTRATOR,
            RoleKey.DIRECTOR_OF_SUPERVISION,
            RoleKey.DEPUTY_DIRECTOR,
            RoleKey.ASSISTANT_DIRECTOR,
            RoleKey.PRUDENTIAL_ANALYST
    );

    private static final Set<RoleKey> STRESS_REVIEW_ROLES = Set.of(
            RoleKey.DIRECTOR_OF_SUPERVISION,
            RoleKey.DEPUTY_DIRECTOR,
            RoleKey.ASSISTANT_DIRECTOR,
            RoleKey.SUPERVISORY_TEAM_LEAD
    );

    private final PrudentialIndicatorRepository indicatorRepository;
    private final StressTestRunRepository stressTestRepository;
    private final InstitutionRepository institutionRepository;
    private final AuditService auditService;

    public PrudentialController(
            PrudentialIndicatorRepository indicatorRepository,
            StressTestRunRepository stressTestRepository,
            InstitutionRepository institutionRepository,
            AuditService auditService
    ) {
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

    @GetMapping("/indicators")
    public List<PrudentialIndicatorEntity> listIndicators(@AuthenticationPrincipal AuthenticatedActor actor) {
        actor.requireRegulator("view-prudential-indicators");
        return indicatorRepository.findAllByOrderByCodeAsc();
    }

    @PostMapping("/indicators/{id}/thresholds")
    public PrudentialIndicatorEntity updateThresholds(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @PathVariable UUID id,
            @Valid @RequestBody UpdateThresholdsRequest req
    ) {
        actor.requireRegulator("manage-prudential-rules");
        if (!THRESHOLD_EDIT_ROLES.contains(actor.role())) {
            throw new ForbiddenActionException("manage-prudential-rules", actor.role().getKey(),
                    "Role " + actor.role().getKey() + " cannot modify prudential thresholds");
        }
        PrudentialIndicatorEntity indicator = indicatorRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Prudential indicator not found: " + id));
        indicator.setAmberThreshold(req.amberThreshold());
        indicator.setRedThreshold(req.redThreshold());
        indicator.setRuleVersion(req.ruleVersion().trim());
        indicator.setUpdatedAt(Instant.now());
        PrudentialIndicatorEntity saved = indicatorRepository.save(indicator);
        auditService.record(actor, "PRUDENTIAL_THRESHOLD_UPDATED", "PrudentialIndicator",
                saved.getId().toString(), saved.getCode() + " " + saved.getRuleVersion());
        return saved;
    }

    @GetMapping("/stress-tests")
    public List<StressTestRunEntity> listStressTests(@AuthenticationPrincipal AuthenticatedActor actor) {
        actor.requireRegulator("view-stress-tests");
        return stressTestRepository.findAllByOrderByReferenceDesc();
    }

    @PostMapping("/stress-tests")
    @ResponseStatus(HttpStatus.CREATED)
    public StressTestRunEntity createStressTest(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @Valid @RequestBody CreateStressTestRequest req
    ) {
        actor.requireRegulator("run-stress-test");
        InstitutionEntity inst = institutionRepository.findById(req.institutionId())
                .orElseThrow(() -> new ResourceNotFoundException("Institution not found: " + req.institutionId()));

        StressTestRunEntity run = new StressTestRunEntity();
        run.setReference("RUN-2026-" + String.format("%03d", stressTestRepository.count() + 10));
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

    @PostMapping("/stress-tests/{id}/review")
    public StressTestRunEntity reviewStressTest(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @PathVariable UUID id,
            @Valid @RequestBody ReviewStressTestRequest req
    ) {
        actor.requireRegulator("review-stress-test");
        if (!STRESS_REVIEW_ROLES.contains(actor.role())) {
            throw new ForbiddenActionException("review-stress-test", actor.role().getKey(),
                    "Role " + actor.role().getKey() + " cannot review stress test runs");
        }
        StressTestRunEntity run = stressTestRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Stress test run not found: " + id));
        run.setStatus(req.decision().trim());
        run.setReviewedByName(actor.fullName());
        StressTestRunEntity saved = stressTestRepository.save(run);
        auditService.record(actor, "STRESS_TEST_REVIEWED", "StressTestRun", saved.getId().toString(),
                saved.getReference() + " -> " + saved.getStatus());
        return saved;
    }
}
