package com.banking.backend.intelligence;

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
    public List<ExaminationProgrammeEntity> listProgrammes(@AuthenticationPrincipal AuthenticatedActor actor) {
        return service.listProgrammes(actor);
    }

    @GetMapping("/peer-benchmarking")
    public List<PeerBenchmarkRow> peerBenchmarking(@AuthenticationPrincipal AuthenticatedActor actor) {
        return service.peerBenchmarking(actor);
    }

    @GetMapping("/systemic-risk")
    public SystemicRiskSummary systemicRisk(@AuthenticationPrincipal AuthenticatedActor actor) {
        return service.systemicRisk(actor);
    }

    @GetMapping("/reports")
    public List<SupervisoryReportEntity> listReports(@AuthenticationPrincipal AuthenticatedActor actor) {
        return service.listReports(actor);
    }

    @PostMapping("/reports")
    @ResponseStatus(HttpStatus.CREATED)
    public SupervisoryReportEntity createReport(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @Valid @RequestBody CreateReportRequest req
    ) {
        return service.createReport(actor, req);
    }

    @PostMapping("/reports/{id}/publish")
    public SupervisoryReportEntity publishReport(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @PathVariable UUID id
    ) {
        return service.publishReport(actor, id);
    }
}
