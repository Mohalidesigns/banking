package com.banking.backend.enforcement;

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
import com.banking.backend.enforcement.EnforcementService.CreateCaseRequest;
import com.banking.backend.enforcement.EnforcementService.UpdateStatusRequest;
import com.banking.backend.enforcement.EnforcementService.CreateDirectiveRequest;
import com.banking.backend.enforcement.EnforcementService.DirectiveResponseRequest;
import com.banking.backend.enforcement.EnforcementService.CreateSanctionRequest;
import com.banking.backend.enforcement.EnforcementService.AppealSanctionRequest;
import com.banking.backend.enforcement.EnforcementService.AddWatchlistRequest;

@RestController
@RequestMapping("/api/v1/enforcement")
public class EnforcementController {

    private final EnforcementService service;

    public EnforcementController(EnforcementService service) {
        this.service = service;
    }

    // --- Cases ---

    @GetMapping("/cases")
    public List<EnforcementCaseEntity> listCases(@AuthenticationPrincipal AuthenticatedActor actor) {
        return service.listCases(actor);
    }

    @PostMapping("/cases")
    @ResponseStatus(HttpStatus.CREATED)
    public EnforcementCaseEntity createCase(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @Valid @RequestBody CreateCaseRequest req
    ) {
        return service.createCase(actor, req);
    }

    @PostMapping("/cases/{id}/status")
    public EnforcementCaseEntity updateCaseStatus(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @PathVariable UUID id,
            @Valid @RequestBody UpdateStatusRequest req
    ) {
        return service.updateCaseStatus(actor, id, req);
    }

    // --- Directives ---

    @GetMapping("/directives")
    public List<DirectiveEntity> listDirectives(@AuthenticationPrincipal AuthenticatedActor actor) {
        return service.listDirectives(actor);
    }

    @GetMapping("/directives/{id}")
    public DirectiveEntity getDirective(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @PathVariable UUID id
    ) {
        return service.getDirective(actor, id);
    }

    @PostMapping("/directives")
    @ResponseStatus(HttpStatus.CREATED)
    public DirectiveEntity createDirective(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @Valid @RequestBody CreateDirectiveRequest req
    ) {
        return service.createDirective(actor, req);
    }

    @PostMapping("/directives/{id}/submit")
    public DirectiveEntity submitDirective(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @PathVariable UUID id
    ) {
        return service.submitDirective(actor, id);
    }

    @PostMapping("/directives/{id}/approve-issue")
    public DirectiveEntity approveAndIssueDirective(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @PathVariable UUID id
    ) {
        return service.approveAndIssueDirective(actor, id);
    }

    @PostMapping("/directives/{id}/acknowledge")
    public DirectiveEntity acknowledgeDirective(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @PathVariable UUID id
    ) {
        return service.acknowledgeDirective(actor, id);
    }

    @PostMapping("/directives/{id}/respond")
    public DirectiveEntity respondToDirective(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @PathVariable UUID id,
            @Valid @RequestBody DirectiveResponseRequest req
    ) {
        return service.respondToDirective(actor, id, req);
    }

    // --- Sanctions ---

    @GetMapping("/sanctions")
    public List<SanctionPenaltyEntity> listSanctions(@AuthenticationPrincipal AuthenticatedActor actor) {
        return service.listSanctions(actor);
    }

    @PostMapping("/sanctions")
    @ResponseStatus(HttpStatus.CREATED)
    public SanctionPenaltyEntity createSanction(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @Valid @RequestBody CreateSanctionRequest req
    ) {
        return service.createSanction(actor, req);
    }

    @PostMapping("/sanctions/{id}/impose")
    public SanctionPenaltyEntity imposeSanction(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @PathVariable UUID id
    ) {
        return service.imposeSanction(actor, id);
    }

    @PostMapping("/sanctions/{id}/appeal")
    public SanctionPenaltyEntity appealSanction(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @PathVariable UUID id,
            @Valid @RequestBody AppealSanctionRequest req
    ) {
        return service.appealSanction(actor, id, req);
    }

    @PostMapping("/sanctions/{id}/lift")
    public SanctionPenaltyEntity liftSanction(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @PathVariable UUID id
    ) {
        return service.liftSanction(actor, id);
    }

    // --- Watchlist ---

    @GetMapping("/watchlist")
    public List<WatchlistEntryEntity> listWatchlist(@AuthenticationPrincipal AuthenticatedActor actor) {
        return service.listWatchlist(actor);
    }

    @PostMapping("/watchlist")
    @ResponseStatus(HttpStatus.CREATED)
    public WatchlistEntryEntity addToWatchlist(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @Valid @RequestBody AddWatchlistRequest req
    ) {
        return service.addToWatchlist(actor, req);
    }

    @PostMapping("/watchlist/{id}/remove")
    public WatchlistEntryEntity removeFromWatchlist(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @PathVariable UUID id
    ) {
        return service.removeFromWatchlist(actor, id);
    }
}
