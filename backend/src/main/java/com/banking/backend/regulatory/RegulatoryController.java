package com.banking.backend.regulatory;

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
    public List<RegulatoryFrameworkEntity> listFrameworks(@AuthenticationPrincipal AuthenticatedActor actor) {
        return service.listFrameworks(actor);
    }

    @PostMapping("/frameworks")
    @ResponseStatus(HttpStatus.CREATED)
    public RegulatoryFrameworkEntity createFramework(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @Valid @RequestBody CreateFrameworkRequest req
    ) {
        return service.createFramework(actor, req);
    }

    @GetMapping("/obligations")
    public List<RegulatoryObligationEntity> listObligations(@AuthenticationPrincipal AuthenticatedActor actor) {
        return service.listObligations(actor);
    }

    @PostMapping("/obligations/{id}/status")
    public RegulatoryObligationEntity updateObligationStatus(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @PathVariable UUID id,
            @Valid @RequestBody UpdateObligationStatusRequest req
    ) {
        return service.updateObligationStatus(actor, id, req);
    }

    @GetMapping("/correspondence")
    public List<CorrespondenceEntity> listCorrespondence(@AuthenticationPrincipal AuthenticatedActor actor) {
        return service.listCorrespondence(actor);
    }

    @PostMapping("/correspondence")
    @ResponseStatus(HttpStatus.CREATED)
    public CorrespondenceEntity createCorrespondence(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @Valid @RequestBody CreateCorrespondenceRequest req
    ) {
        return service.createCorrespondence(actor, req);
    }

    @PostMapping("/correspondence/{id}/issue")
    public CorrespondenceEntity issueCorrespondence(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @PathVariable UUID id
    ) {
        return service.issueCorrespondence(actor, id);
    }

    @PostMapping("/correspondence/{id}/acknowledge")
    public CorrespondenceEntity acknowledgeCorrespondence(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @PathVariable UUID id
    ) {
        return service.acknowledgeCorrespondence(actor, id);
    }

    @PostMapping("/correspondence/{id}/respond")
    public CorrespondenceEntity respondCorrespondence(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @PathVariable UUID id,
            @Valid @RequestBody RespondCorrespondenceRequest req
    ) {
        return service.respondCorrespondence(actor, id, req);
    }
}
