package com.banking.backend.regulatory;

import com.banking.backend.regulatory.dto.RegulatoryDtos.CorrespondenceDto;
import com.banking.backend.regulatory.dto.RegulatoryDtos.RegulatoryFrameworkDto;
import com.banking.backend.regulatory.dto.RegulatoryDtos.RegulatoryObligationDto;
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
import com.banking.backend.regulatory.RegulatoryService.CreateFrameworkRequest;
import com.banking.backend.regulatory.RegulatoryService.UpdateObligationStatusRequest;
import com.banking.backend.regulatory.RegulatoryService.CreateCorrespondenceRequest;
import com.banking.backend.regulatory.RegulatoryService.RespondCorrespondenceRequest;

@RestController
@RequestMapping("/api/v1/regulatory")
public class RegulatoryController {

    private final RegulatoryService service;

    public RegulatoryController(RegulatoryService service) {
        this.service = service;
    }

    @GetMapping("/frameworks")
    public Object listFrameworks(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @RequestParam(required = false) Integer page,
            @RequestParam(required = false) Integer size
    ) {
        return Paging.respond(service.listFrameworks(actor), page, size, RegulatoryFrameworkDto::from);
    }

    @PostMapping("/frameworks")
    @ResponseStatus(HttpStatus.CREATED)
    public RegulatoryFrameworkDto createFramework(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @Valid @RequestBody CreateFrameworkRequest req
    ) {
        return RegulatoryFrameworkDto.from(service.createFramework(actor, req));
    }

    @GetMapping("/obligations")
    public Object listObligations(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @RequestParam(required = false) Integer page,
            @RequestParam(required = false) Integer size
    ) {
        return Paging.respond(service.listObligations(actor), page, size, RegulatoryObligationDto::from);
    }

    @PostMapping("/obligations/{id}/status")
    public RegulatoryObligationDto updateObligationStatus(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @PathVariable UUID id,
            @Valid @RequestBody UpdateObligationStatusRequest req
    ) {
        return RegulatoryObligationDto.from(service.updateObligationStatus(actor, id, req));
    }

    @GetMapping("/correspondence")
    public Object listCorrespondence(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @RequestParam(required = false) Integer page,
            @RequestParam(required = false) Integer size
    ) {
        return Paging.respond(service.listCorrespondence(actor), page, size, CorrespondenceDto::from);
    }

    @PostMapping("/correspondence")
    @ResponseStatus(HttpStatus.CREATED)
    public CorrespondenceDto createCorrespondence(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @Valid @RequestBody CreateCorrespondenceRequest req
    ) {
        return CorrespondenceDto.from(service.createCorrespondence(actor, req));
    }

    @PostMapping("/correspondence/{id}/issue")
    public CorrespondenceDto issueCorrespondence(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @PathVariable UUID id
    ) {
        return CorrespondenceDto.from(service.issueCorrespondence(actor, id));
    }

    @PostMapping("/correspondence/{id}/acknowledge")
    public CorrespondenceDto acknowledgeCorrespondence(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @PathVariable UUID id
    ) {
        return CorrespondenceDto.from(service.acknowledgeCorrespondence(actor, id));
    }

    @PostMapping("/correspondence/{id}/respond")
    public CorrespondenceDto respondCorrespondence(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @PathVariable UUID id,
            @Valid @RequestBody RespondCorrespondenceRequest req
    ) {
        return CorrespondenceDto.from(service.respondCorrespondence(actor, id, req));
    }
}
