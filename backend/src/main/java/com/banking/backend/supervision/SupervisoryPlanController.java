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
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;
import com.banking.backend.supervision.SupervisoryPlanService.CreatePlanRequest;

@RestController
@RequestMapping("/api/v1/supervisory-plans")
public class SupervisoryPlanController {

    private final SupervisoryPlanService service;

    public SupervisoryPlanController(SupervisoryPlanService service) {
        this.service = service;
    }

    @GetMapping
    public List<SupervisoryPlanEntity> list(@AuthenticationPrincipal AuthenticatedActor actor) {
        return service.list(actor);
    }

    @GetMapping("/{id}")
    public SupervisoryPlanEntity getById(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @PathVariable UUID id
    ) {
        return service.getById(actor, id);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public SupervisoryPlanEntity create(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @Valid @RequestBody CreatePlanRequest req
    ) {
        return service.create(actor, req);
    }

    @PostMapping("/{id}/submit")
    public SupervisoryPlanEntity submit(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @PathVariable UUID id
    ) {
        return service.submit(actor, id);
    }

    @PostMapping("/{id}/approve")
    public SupervisoryPlanEntity approve(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @PathVariable UUID id
    ) {
        return service.approve(actor, id);
    }
}
