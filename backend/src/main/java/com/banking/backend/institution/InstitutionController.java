package com.banking.backend.institution;

import com.banking.backend.auth.AuthenticatedActor;
import com.banking.backend.institution.dto.InstitutionDtos.AssignTeamRequest;
import com.banking.backend.institution.dto.InstitutionDtos.CreateInstitutionRequest;
import com.banking.backend.institution.dto.InstitutionDtos.InstitutionDto;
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

@RestController
@RequestMapping("/api/v1/institutions")
public class InstitutionController {

    private final InstitutionService service;

    public InstitutionController(InstitutionService service) {
        this.service = service;
    }

    @GetMapping
    public List<InstitutionDto> list(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @RequestParam(required = false) String search,
            @RequestParam(required = false) String category,
            @RequestParam(required = false) String licenceStatus,
            @RequestParam(required = false) String riskRating,
            @RequestParam(required = false) UUID jurisdictionId
    ) {
        return service.list(actor, search, category, licenceStatus, riskRating, jurisdictionId);
    }

    @GetMapping("/{id}")
    public InstitutionDto getById(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @PathVariable UUID id
    ) {
        return service.getById(actor, id);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public InstitutionDto create(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @Valid @RequestBody CreateInstitutionRequest req
    ) {
        return service.create(actor, req);
    }

    @PostMapping("/{id}/assign-team")
    public InstitutionDto assignTeam(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @PathVariable UUID id,
            @Valid @RequestBody AssignTeamRequest req
    ) {
        return service.assignTeam(actor, id, req);
    }
}
