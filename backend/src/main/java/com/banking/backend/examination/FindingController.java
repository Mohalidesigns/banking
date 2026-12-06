package com.banking.backend.examination;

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
import com.banking.backend.examination.FindingService.RaiseFindingRequest;

@RestController
@RequestMapping("/api/v1/findings")
public class FindingController {

    private final FindingService service;

    public FindingController(FindingService service) {
        this.service = service;
    }

    @GetMapping
    public List<SupervisoryFindingEntity> list(@AuthenticationPrincipal AuthenticatedActor actor) {
        return service.list(actor);
    }

    @GetMapping("/{id}")
    public SupervisoryFindingEntity getById(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @PathVariable UUID id
    ) {
        return service.getById(actor, id);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public SupervisoryFindingEntity raiseFinding(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @Valid @RequestBody RaiseFindingRequest req
    ) {
        return service.raiseFinding(actor, req);
    }

    @PostMapping("/{id}/approve")
    public SupervisoryFindingEntity approveFinding(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @PathVariable UUID id
    ) {
        return service.approveFinding(actor, id);
    }
}
