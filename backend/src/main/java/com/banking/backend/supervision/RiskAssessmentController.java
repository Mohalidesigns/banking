package com.banking.backend.supervision;

import com.banking.backend.auth.AuthenticatedActor;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;
import com.banking.backend.supervision.RiskAssessmentService.CreateAssessmentRequest;
import com.banking.backend.supervision.RiskAssessmentService.DecisionRequest;

@RestController
@RequestMapping("/api/v1/risk-assessments")
public class RiskAssessmentController {

    private final RiskAssessmentService service;

    public RiskAssessmentController(RiskAssessmentService service) {
        this.service = service;
    }

    @GetMapping("/methodologies")
    public List<RiskMethodologyEntity> methodologies(@AuthenticationPrincipal AuthenticatedActor actor) {
        return service.methodologies(actor);
    }

    @GetMapping
    public List<RiskAssessmentEntity> list(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @RequestParam(required = false) UUID institutionId,
            @RequestParam(required = false) String status
    ) {
        return service.list(actor, institutionId, status);
    }

    @GetMapping("/{id}")
    public RiskAssessmentEntity getById(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @PathVariable UUID id
    ) {
        return service.getById(actor, id);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public RiskAssessmentEntity create(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @Valid @RequestBody CreateAssessmentRequest req
    ) {
        return service.create(actor, req);
    }

    @PostMapping("/{id}/submit")
    public RiskAssessmentEntity submit(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @PathVariable UUID id
    ) {
        return service.submit(actor, id);
    }

    @PostMapping("/{id}/approve")
    public RiskAssessmentEntity approve(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @PathVariable UUID id,
            @RequestBody(required = false) DecisionRequest req
    ) {
        return service.approve(actor, id, req);
    }

    @PostMapping("/{id}/return")
    public RiskAssessmentEntity returnAssessment(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @PathVariable UUID id,
            @RequestBody(required = false) DecisionRequest req
    ) {
        return service.returnAssessment(actor, id, req);
    }
}
