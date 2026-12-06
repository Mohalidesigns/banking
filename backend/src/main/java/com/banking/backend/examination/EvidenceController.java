package com.banking.backend.examination;

import com.banking.backend.examination.dto.ExaminationDtos.EvidenceItemDto;
import com.banking.backend.common.api.Paging;
import com.banking.backend.auth.AuthenticatedActor;
import jakarta.validation.Valid;
import org.springframework.core.io.Resource;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;
import java.util.UUID;
import com.banking.backend.examination.EvidenceService.UploadEvidenceRequest;

@RestController
@RequestMapping("/api/v1/evidence")
public class EvidenceController {

    private final EvidenceService service;

    public EvidenceController(EvidenceService service) {
        this.service = service;
    }

    @GetMapping
    public Object list(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @RequestParam(required = false) Integer page,
            @RequestParam(required = false) Integer size
    ) {
        return Paging.respond(service.list(actor), page, size, EvidenceItemDto::from);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public EvidenceItemDto upload(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @Valid @RequestBody UploadEvidenceRequest req
    ) {
        return EvidenceItemDto.from(service.upload(actor, req));
    }

    @PostMapping(value = "/upload", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    public EvidenceItemDto uploadFile(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @RequestParam("file") MultipartFile file,
            @RequestParam(value = "institutionId", required = false) UUID institutionId,
            @RequestParam(value = "examinationId", required = false) UUID examinationId,
            @RequestParam(value = "findingId", required = false) UUID findingId,
            @RequestParam(value = "capId", required = false) UUID capId,
            @RequestParam("title") String title,
            @RequestParam("category") String category,
            @RequestParam(value = "confidentiality", required = false) String confidentiality
    ) {
        return EvidenceItemDto.from(service.uploadFile(actor, file, institutionId, examinationId, findingId, capId, title, category, confidentiality));
    }

    @GetMapping("/{id}/download")
    public ResponseEntity<Resource> download(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @PathVariable UUID id
    ) {
        return service.download(actor, id);
    }
}
