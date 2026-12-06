package com.banking.backend.surveillance;

import com.banking.backend.surveillance.dto.SurveillanceDtos.ReturnSubmissionDto;
import com.banking.backend.common.api.Paging;
import com.banking.backend.auth.AuthenticatedActor;
import jakarta.validation.Valid;
import org.springframework.core.io.Resource;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;
import java.util.UUID;
import com.banking.backend.surveillance.ReturnsService.SubmitReturnRequest;
import com.banking.backend.surveillance.ReturnsService.ReviewReturnRequest;

@RestController
@RequestMapping("/api/v1/returns")
public class ReturnsController {

    private final ReturnsService service;

    public ReturnsController(ReturnsService service) {
        this.service = service;
    }

    @GetMapping
    public Object list(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @RequestParam(required = false) Integer page,
            @RequestParam(required = false) Integer size
    ) {
        return Paging.respond(service.list(actor), page, size, ReturnSubmissionDto::from);
    }

    @PostMapping("/{id}/submit")
    public ReturnSubmissionDto submit(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @PathVariable UUID id,
            @Valid @RequestBody SubmitReturnRequest req
    ) {
        return ReturnSubmissionDto.from(service.submit(actor, id, req));
    }

    @PostMapping(value = "/{id}/upload", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ReturnSubmissionDto uploadReturnFile(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @PathVariable UUID id,
            @RequestParam("file") MultipartFile file
    ) {
        return ReturnSubmissionDto.from(service.uploadReturnFile(actor, id, file));
    }

    @GetMapping("/{id}/download")
    public ResponseEntity<Resource> downloadReturnFile(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @PathVariable UUID id
    ) {
        return service.downloadReturnFile(actor, id);
    }

    @PostMapping("/{id}/review")
    public ReturnSubmissionDto review(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @PathVariable UUID id,
            @Valid @RequestBody ReviewReturnRequest req
    ) {
        return ReturnSubmissionDto.from(service.review(actor, id, req));
    }
}
