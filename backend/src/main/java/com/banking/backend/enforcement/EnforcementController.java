package com.banking.backend.enforcement;

import com.banking.backend.enforcement.dto.EnforcementDtos.DirectiveDto;
import com.banking.backend.enforcement.dto.EnforcementDtos.EnforcementCaseDto;
import com.banking.backend.enforcement.dto.EnforcementDtos.SanctionPenaltyDto;
import com.banking.backend.enforcement.dto.EnforcementDtos.WatchlistEntryDto;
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
    public Object listCases(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @RequestParam(required = false) Integer page,
            @RequestParam(required = false) Integer size
    ) {
        return Paging.respond(service.listCases(actor), page, size, EnforcementCaseDto::from);
    }

    @PostMapping("/cases")
    @ResponseStatus(HttpStatus.CREATED)
    public EnforcementCaseDto createCase(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @Valid @RequestBody CreateCaseRequest req
    ) {
        return EnforcementCaseDto.from(service.createCase(actor, req));
    }

    @PostMapping("/cases/{id}/status")
    public EnforcementCaseDto updateCaseStatus(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @PathVariable UUID id,
            @Valid @RequestBody UpdateStatusRequest req
    ) {
        return EnforcementCaseDto.from(service.updateCaseStatus(actor, id, req));
    }

    // --- Directives ---

    @GetMapping("/directives")
    public Object listDirectives(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @RequestParam(required = false) Integer page,
            @RequestParam(required = false) Integer size
    ) {
        return Paging.respond(service.listDirectives(actor), page, size, DirectiveDto::from);
    }

    @GetMapping("/directives/{id}")
    public DirectiveDto getDirective(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @PathVariable UUID id
    ) {
        return DirectiveDto.from(service.getDirective(actor, id));
    }

    @PostMapping("/directives")
    @ResponseStatus(HttpStatus.CREATED)
    public DirectiveDto createDirective(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @Valid @RequestBody CreateDirectiveRequest req
    ) {
        return DirectiveDto.from(service.createDirective(actor, req));
    }

    @PostMapping("/directives/{id}/submit")
    public DirectiveDto submitDirective(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @PathVariable UUID id
    ) {
        return DirectiveDto.from(service.submitDirective(actor, id));
    }

    @PostMapping("/directives/{id}/approve-issue")
    public DirectiveDto approveAndIssueDirective(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @PathVariable UUID id
    ) {
        return DirectiveDto.from(service.approveAndIssueDirective(actor, id));
    }

    @PostMapping("/directives/{id}/acknowledge")
    public DirectiveDto acknowledgeDirective(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @PathVariable UUID id
    ) {
        return DirectiveDto.from(service.acknowledgeDirective(actor, id));
    }

    @PostMapping("/directives/{id}/respond")
    public DirectiveDto respondToDirective(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @PathVariable UUID id,
            @Valid @RequestBody DirectiveResponseRequest req
    ) {
        return DirectiveDto.from(service.respondToDirective(actor, id, req));
    }

    // --- Sanctions ---

    @GetMapping("/sanctions")
    public Object listSanctions(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @RequestParam(required = false) Integer page,
            @RequestParam(required = false) Integer size
    ) {
        return Paging.respond(service.listSanctions(actor), page, size, SanctionPenaltyDto::from);
    }

    @PostMapping("/sanctions")
    @ResponseStatus(HttpStatus.CREATED)
    public SanctionPenaltyDto createSanction(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @Valid @RequestBody CreateSanctionRequest req
    ) {
        return SanctionPenaltyDto.from(service.createSanction(actor, req));
    }

    @PostMapping("/sanctions/{id}/impose")
    public SanctionPenaltyDto imposeSanction(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @PathVariable UUID id
    ) {
        return SanctionPenaltyDto.from(service.imposeSanction(actor, id));
    }

    @PostMapping("/sanctions/{id}/appeal")
    public SanctionPenaltyDto appealSanction(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @PathVariable UUID id,
            @Valid @RequestBody AppealSanctionRequest req
    ) {
        return SanctionPenaltyDto.from(service.appealSanction(actor, id, req));
    }

    @PostMapping("/sanctions/{id}/lift")
    public SanctionPenaltyDto liftSanction(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @PathVariable UUID id
    ) {
        return SanctionPenaltyDto.from(service.liftSanction(actor, id));
    }

    // --- Watchlist ---

    @GetMapping("/watchlist")
    public Object listWatchlist(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @RequestParam(required = false) Integer page,
            @RequestParam(required = false) Integer size
    ) {
        return Paging.respond(service.listWatchlist(actor), page, size, WatchlistEntryDto::from);
    }

    @PostMapping("/watchlist")
    @ResponseStatus(HttpStatus.CREATED)
    public WatchlistEntryDto addToWatchlist(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @Valid @RequestBody AddWatchlistRequest req
    ) {
        return WatchlistEntryDto.from(service.addToWatchlist(actor, req));
    }

    @PostMapping("/watchlist/{id}/remove")
    public WatchlistEntryDto removeFromWatchlist(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @PathVariable UUID id
    ) {
        return WatchlistEntryDto.from(service.removeFromWatchlist(actor, id));
    }
}
