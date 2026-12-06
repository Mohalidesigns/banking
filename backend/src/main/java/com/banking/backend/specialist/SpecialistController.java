package com.banking.backend.specialist;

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
    public List<SpecialistAssessmentEntity> list(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @RequestParam(required = false) String domain
    ) {
        return service.list(actor, domain);
    }

    @GetMapping("/assessments/{id}")
    public SpecialistAssessmentEntity getById(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @PathVariable UUID id
    ) {
        return service.getById(actor, id);
    }

    @PostMapping("/assessments")
    @ResponseStatus(HttpStatus.CREATED)
    public SpecialistAssessmentEntity create(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @Valid @RequestBody CreateSpecialistAssessmentRequest req
    ) {
        return service.create(actor, req);
    }

    @PostMapping("/assessments/{id}/start")
    public SpecialistAssessmentEntity start(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @PathVariable UUID id
    ) {
        return service.start(actor, id);
    }

    @PostMapping("/assessments/{id}/submit-review")
    public SpecialistAssessmentEntity submitForReview(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @PathVariable UUID id,
            @Valid @RequestBody ReportDraftRequest req
    ) {
        return service.submitForReview(actor, id, req);
    }

    @PostMapping("/assessments/{id}/issue-report")
    public SpecialistAssessmentEntity issueReport(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @PathVariable UUID id
    ) {
        return service.issueReport(actor, id);
    }

    @PostMapping("/assessments/{id}/complete")
    public SpecialistAssessmentEntity complete(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @PathVariable UUID id
    ) {
        return service.complete(actor, id);
    }
}
