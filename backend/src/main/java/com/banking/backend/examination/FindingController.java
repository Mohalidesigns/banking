package com.banking.backend.examination;

import com.banking.backend.examination.dto.ExaminationDtos.SupervisoryFindingDto;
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
import com.banking.backend.examination.FindingService.RaiseFindingRequest;

@RestController
@RequestMapping("/api/v1/findings")
public class FindingController {

    private final FindingService service;

    public FindingController(FindingService service) {
        this.service = service;
    }

    @GetMapping
    public Object list(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @RequestParam(required = false) Integer page,
            @RequestParam(required = false) Integer size
    ) {
        return Paging.respond(service.list(actor), page, size, SupervisoryFindingDto::from);
    }

    @GetMapping("/{id}")
    public SupervisoryFindingDto getById(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @PathVariable UUID id
    ) {
        return SupervisoryFindingDto.from(service.getById(actor, id));
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public SupervisoryFindingDto raiseFinding(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @Valid @RequestBody RaiseFindingRequest req
    ) {
        return SupervisoryFindingDto.from(service.raiseFinding(actor, req));
    }

    @PostMapping("/{id}/approve")
    public SupervisoryFindingDto approveFinding(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @PathVariable UUID id
    ) {
        return SupervisoryFindingDto.from(service.approveFinding(actor, id));
    }
}
