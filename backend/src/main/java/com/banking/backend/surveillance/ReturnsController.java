package com.banking.backend.surveillance;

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
    public List<ReturnSubmissionEntity> list(@AuthenticationPrincipal AuthenticatedActor actor) {
        return service.list(actor);
    }

    @PostMapping("/{id}/submit")
    public ReturnSubmissionEntity submit(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @PathVariable UUID id,
            @Valid @RequestBody SubmitReturnRequest req
    ) {
        return service.submit(actor, id, req);
    }

    @PostMapping(value = "/{id}/upload", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ReturnSubmissionEntity uploadReturnFile(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @PathVariable UUID id,
            @RequestParam("file") MultipartFile file
    ) {
        return service.uploadReturnFile(actor, id, file);
    }

    @GetMapping("/{id}/download")
    public ResponseEntity<Resource> downloadReturnFile(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @PathVariable UUID id
    ) {
        return service.downloadReturnFile(actor, id);
    }

    @PostMapping("/{id}/review")
    public ReturnSubmissionEntity review(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @PathVariable UUID id,
            @Valid @RequestBody ReviewReturnRequest req
    ) {
        return service.review(actor, id, req);
    }
}
