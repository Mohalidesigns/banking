package com.banking.backend.examination;

import com.banking.backend.examination.dto.ExaminationDtos.ExaminationDto;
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
    public Object list(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @RequestParam(required = false) Integer page,
            @RequestParam(required = false) Integer size
    ) {
        return Paging.respond(service.list(actor), page, size, ExaminationDto::from);
    }

    @GetMapping("/{id}")
    public ExaminationDto getById(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @PathVariable UUID id
    ) {
        return ExaminationDto.from(service.getById(actor, id));
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public ExaminationDto create(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @Valid @RequestBody CreateExamRequest req
    ) {
        return ExaminationDto.from(service.create(actor, req));
    }

    @PostMapping("/{id}/stage")
    public ExaminationDto updateStage(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @PathVariable UUID id,
            @Valid @RequestBody StageUpdateRequest req
    ) {
        return ExaminationDto.from(service.updateStage(actor, id, req));
    }
}
