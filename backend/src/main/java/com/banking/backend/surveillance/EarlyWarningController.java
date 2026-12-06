package com.banking.backend.surveillance;

import com.banking.backend.auth.AuthenticatedActor;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/early-warnings")
public class EarlyWarningController {

    private final EarlyWarningService service;

    public EarlyWarningController(EarlyWarningService service) {
        this.service = service;
    }

    @GetMapping
    public List<EarlyWarningAlertEntity> list(@AuthenticationPrincipal AuthenticatedActor actor) {
        return service.list(actor);
    }

    @PostMapping("/{id}/acknowledge")
    public EarlyWarningAlertEntity acknowledge(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @PathVariable UUID id
    ) {
        return service.acknowledge(actor, id);
    }

    @PostMapping("/{id}/convert-to-exam")
    public EarlyWarningAlertEntity convertToExam(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @PathVariable UUID id
    ) {
        return service.convertToExam(actor, id);
    }
}
