package com.banking.backend.prudential;

import com.banking.backend.auth.AuthenticatedActor;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;
import com.banking.backend.prudential.PrudentialService.UpdateThresholdsRequest;
import com.banking.backend.prudential.PrudentialService.CreateStressTestRequest;
import com.banking.backend.prudential.PrudentialService.ReviewStressTestRequest;

@RestController
@RequestMapping("/api/v1/prudential")
public class PrudentialController {

    private final PrudentialService service;

    public PrudentialController(PrudentialService service) {
        this.service = service;
    }

    @GetMapping("/indicators")
    public List<PrudentialIndicatorEntity> listIndicators(@AuthenticationPrincipal AuthenticatedActor actor) {
        return service.listIndicators(actor);
    }

    @PostMapping("/indicators/{id}/thresholds")
    public PrudentialIndicatorEntity updateThresholds(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @PathVariable UUID id,
            @Valid @RequestBody UpdateThresholdsRequest req
    ) {
        return service.updateThresholds(actor, id, req);
    }

    @GetMapping("/stress-tests")
    public List<StressTestRunEntity> listStressTests(@AuthenticationPrincipal AuthenticatedActor actor) {
        return service.listStressTests(actor);
    }

    @PostMapping("/stress-tests")
    @ResponseStatus(HttpStatus.CREATED)
    public StressTestRunEntity createStressTest(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @Valid @RequestBody CreateStressTestRequest req
    ) {
        return service.createStressTest(actor, req);
    }

    @PostMapping("/stress-tests/{id}/review")
    public StressTestRunEntity reviewStressTest(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @PathVariable UUID id,
            @Valid @RequestBody ReviewStressTestRequest req
    ) {
        return service.reviewStressTest(actor, id, req);
    }
}
