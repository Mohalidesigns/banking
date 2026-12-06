package com.banking.backend.specialist;

import com.banking.backend.specialist.dto.SpecialistDtos.SpecialistAssessmentDto;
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
import com.banking.backend.specialist.SpecialistService.CreateSpecialistAssessmentRequest;
import com.banking.backend.specialist.SpecialistService.ReportDraftRequest;

@RestController
@RequestMapping("/api/v1/specialist")
public class SpecialistController {

    private final SpecialistService service;

    public SpecialistController(SpecialistService service) {
        this.service = service;
    }

    @GetMapping("/assessments")
    public Object list(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @RequestParam(required = false) String domain,
            @RequestParam(required = false) Integer page,
            @RequestParam(required = false) Integer size
    ) {
        return Paging.respond(service.list(actor, domain), page, size, SpecialistAssessmentDto::from);
    }

    @GetMapping("/assessments/{id}")
    public SpecialistAssessmentDto getById(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @PathVariable UUID id
    ) {
        return SpecialistAssessmentDto.from(service.getById(actor, id));
    }

    @PostMapping("/assessments")
    @ResponseStatus(HttpStatus.CREATED)
    public SpecialistAssessmentDto create(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @Valid @RequestBody CreateSpecialistAssessmentRequest req
    ) {
        return SpecialistAssessmentDto.from(service.create(actor, req));
    }

    @PostMapping("/assessments/{id}/start")
    public SpecialistAssessmentDto start(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @PathVariable UUID id
    ) {
        return SpecialistAssessmentDto.from(service.start(actor, id));
    }

    @PostMapping("/assessments/{id}/submit-review")
    public SpecialistAssessmentDto submitForReview(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @PathVariable UUID id,
            @Valid @RequestBody ReportDraftRequest req
    ) {
        return SpecialistAssessmentDto.from(service.submitForReview(actor, id, req));
    }

    @PostMapping("/assessments/{id}/issue-report")
    public SpecialistAssessmentDto issueReport(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @PathVariable UUID id
    ) {
        return SpecialistAssessmentDto.from(service.issueReport(actor, id));
    }

    @PostMapping("/assessments/{id}/complete")
    public SpecialistAssessmentDto complete(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @PathVariable UUID id
    ) {
        return SpecialistAssessmentDto.from(service.complete(actor, id));
    }
}
