package com.banking.backend.surveillance;

import com.banking.backend.surveillance.dto.SurveillanceDtos.EarlyWarningAlertDto;
import com.banking.backend.common.api.Paging;
import org.springframework.web.bind.annotation.RequestParam;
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
    public Object list(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @RequestParam(required = false) Integer page,
            @RequestParam(required = false) Integer size
    ) {
        return Paging.respond(service.list(actor), page, size, EarlyWarningAlertDto::from);
    }

    @PostMapping("/{id}/acknowledge")
    public EarlyWarningAlertDto acknowledge(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @PathVariable UUID id
    ) {
        return EarlyWarningAlertDto.from(service.acknowledge(actor, id));
    }

    @PostMapping("/{id}/convert-to-exam")
    public EarlyWarningAlertDto convertToExam(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @PathVariable UUID id
    ) {
        return EarlyWarningAlertDto.from(service.convertToExam(actor, id));
    }
}
