package com.banking.backend.supervision;

import com.banking.backend.supervision.dto.SupervisionDtos.RiskAssessmentDto;
import com.banking.backend.supervision.dto.SupervisionDtos.RiskMethodologyDto;
import com.banking.backend.common.api.Paging;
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
    public Object methodologies(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @RequestParam(required = false) Integer page,
            @RequestParam(required = false) Integer size
    ) {
        return Paging.respond(service.methodologies(actor), page, size, RiskMethodologyDto::from);
    }

    @GetMapping
    public Object list(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @RequestParam(required = false) UUID institutionId,
            @RequestParam(required = false) String status,
            @RequestParam(required = false) Integer page,
            @RequestParam(required = false) Integer size
    ) {
        return Paging.respond(service.list(actor, institutionId, status), page, size, RiskAssessmentDto::from);
    }

    @GetMapping("/{id}")
    public RiskAssessmentDto getById(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @PathVariable UUID id
    ) {
        return RiskAssessmentDto.from(service.getById(actor, id));
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public RiskAssessmentDto create(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @Valid @RequestBody CreateAssessmentRequest req
    ) {
        return RiskAssessmentDto.from(service.create(actor, req));
    }

    @PostMapping("/{id}/submit")
    public RiskAssessmentDto submit(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @PathVariable UUID id
    ) {
        return RiskAssessmentDto.from(service.submit(actor, id));
    }

    @PostMapping("/{id}/approve")
    public RiskAssessmentDto approve(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @PathVariable UUID id,
            @RequestBody(required = false) DecisionRequest req
    ) {
        return RiskAssessmentDto.from(service.approve(actor, id, req));
    }

    @PostMapping("/{id}/return")
    public RiskAssessmentDto returnAssessment(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @PathVariable UUID id,
            @RequestBody(required = false) DecisionRequest req
    ) {
        return RiskAssessmentDto.from(service.returnAssessment(actor, id, req));
    }
}
