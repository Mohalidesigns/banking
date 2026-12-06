package com.banking.backend.prudential;

import com.banking.backend.prudential.dto.PrudentialDtos.PrudentialIndicatorDto;
import com.banking.backend.prudential.dto.PrudentialDtos.StressTestRunDto;
import com.banking.backend.common.api.Paging;
import org.springframework.web.bind.annotation.RequestParam;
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
    public Object listIndicators(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @RequestParam(required = false) Integer page,
            @RequestParam(required = false) Integer size
    ) {
        return Paging.respond(service.listIndicators(actor), page, size, PrudentialIndicatorDto::from);
    }

    @PostMapping("/indicators/{id}/thresholds")
    public PrudentialIndicatorDto updateThresholds(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @PathVariable UUID id,
            @Valid @RequestBody UpdateThresholdsRequest req
    ) {
        return PrudentialIndicatorDto.from(service.updateThresholds(actor, id, req));
    }

    @GetMapping("/stress-tests")
    public Object listStressTests(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @RequestParam(required = false) Integer page,
            @RequestParam(required = false) Integer size
    ) {
        return Paging.respond(service.listStressTests(actor), page, size, StressTestRunDto::from);
    }

    @PostMapping("/stress-tests")
    @ResponseStatus(HttpStatus.CREATED)
    public StressTestRunDto createStressTest(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @Valid @RequestBody CreateStressTestRequest req
    ) {
        return StressTestRunDto.from(service.createStressTest(actor, req));
    }

    @PostMapping("/stress-tests/{id}/review")
    public StressTestRunDto reviewStressTest(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @PathVariable UUID id,
            @Valid @RequestBody ReviewStressTestRequest req
    ) {
        return StressTestRunDto.from(service.reviewStressTest(actor, id, req));
    }
}
