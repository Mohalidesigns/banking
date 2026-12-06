package com.banking.backend.examination;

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
import com.banking.backend.examination.ExaminationService.CreateExamRequest;
import com.banking.backend.examination.ExaminationService.StageUpdateRequest;

@RestController
@RequestMapping("/api/v1/examinations")
public class ExaminationController {

    private final ExaminationService service;

    public ExaminationController(ExaminationService service) {
        this.service = service;
    }

    @GetMapping
    public List<ExaminationEntity> list(@AuthenticationPrincipal AuthenticatedActor actor) {
        return service.list(actor);
    }

    @GetMapping("/{id}")
    public ExaminationEntity getById(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @PathVariable UUID id
    ) {
        return service.getById(actor, id);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public ExaminationEntity create(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @Valid @RequestBody CreateExamRequest req
    ) {
        return service.create(actor, req);
    }

    @PostMapping("/{id}/stage")
    public ExaminationEntity updateStage(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @PathVariable UUID id,
            @Valid @RequestBody StageUpdateRequest req
    ) {
        return service.updateStage(actor, id, req);
    }
}
