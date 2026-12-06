package com.banking.backend.intelligence;

import com.banking.backend.intelligence.dto.IntelligenceDtos.ExaminationProgrammeDto;
import com.banking.backend.intelligence.dto.IntelligenceDtos.SupervisoryReportDto;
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
import com.banking.backend.intelligence.IntelligenceService.PeerBenchmarkRow;
import com.banking.backend.intelligence.IntelligenceService.SystemicRiskSummary;
import com.banking.backend.intelligence.IntelligenceService.CreateReportRequest;

@RestController
@RequestMapping("/api/v1/intelligence")
public class IntelligenceController {

    private final IntelligenceService service;

    public IntelligenceController(IntelligenceService service) {
        this.service = service;
    }

    @GetMapping("/programmes")
    public Object listProgrammes(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @RequestParam(required = false) Integer page,
            @RequestParam(required = false) Integer size
    ) {
        return Paging.respond(service.listProgrammes(actor), page, size, ExaminationProgrammeDto::from);
    }

    @GetMapping("/peer-benchmarking")
    public Object peerBenchmarking(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @RequestParam(required = false) Integer page,
            @RequestParam(required = false) Integer size
    ) {
        return Paging.respond(service.peerBenchmarking(actor), page, size, row -> row);
    }

    @GetMapping("/systemic-risk")
    public SystemicRiskSummary systemicRisk(@AuthenticationPrincipal AuthenticatedActor actor) {
        return service.systemicRisk(actor);
    }

    @GetMapping("/reports")
    public Object listReports(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @RequestParam(required = false) Integer page,
            @RequestParam(required = false) Integer size
    ) {
        return Paging.respond(service.listReports(actor), page, size, SupervisoryReportDto::from);
    }

    @PostMapping("/reports")
    @ResponseStatus(HttpStatus.CREATED)
    public SupervisoryReportDto createReport(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @Valid @RequestBody CreateReportRequest req
    ) {
        return SupervisoryReportDto.from(service.createReport(actor, req));
    }

    @PostMapping("/reports/{id}/publish")
    public SupervisoryReportDto publishReport(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @PathVariable UUID id
    ) {
        return SupervisoryReportDto.from(service.publishReport(actor, id));
    }
}
