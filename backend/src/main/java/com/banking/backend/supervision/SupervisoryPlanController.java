package com.banking.backend.supervision;

import com.banking.backend.supervision.dto.SupervisionDtos.SupervisoryPlanDto;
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
import com.banking.backend.supervision.SupervisoryPlanService.CreatePlanRequest;

@RestController
@RequestMapping("/api/v1/supervisory-plans")
public class SupervisoryPlanController {

    private final SupervisoryPlanService service;

    public SupervisoryPlanController(SupervisoryPlanService service) {
        this.service = service;
    }

    @GetMapping
    public Object list(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @RequestParam(required = false) Integer page,
            @RequestParam(required = false) Integer size
    ) {
        return Paging.respond(service.list(actor), page, size, SupervisoryPlanDto::from);
    }

    @GetMapping("/{id}")
    public SupervisoryPlanDto getById(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @PathVariable UUID id
    ) {
        return SupervisoryPlanDto.from(service.getById(actor, id));
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public SupervisoryPlanDto create(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @Valid @RequestBody CreatePlanRequest req
    ) {
        return SupervisoryPlanDto.from(service.create(actor, req));
    }

    @PostMapping("/{id}/submit")
    public SupervisoryPlanDto submit(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @PathVariable UUID id
    ) {
        return SupervisoryPlanDto.from(service.submit(actor, id));
    }

    @PostMapping("/{id}/approve")
    public SupervisoryPlanDto approve(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @PathVariable UUID id
    ) {
        return SupervisoryPlanDto.from(service.approve(actor, id));
    }
}
