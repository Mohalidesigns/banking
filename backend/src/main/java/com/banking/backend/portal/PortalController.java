package com.banking.backend.portal;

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
import com.banking.backend.portal.PortalService.PortalDashboardDto;
import com.banking.backend.portal.PortalService.PortalDocumentsResponse;
import com.banking.backend.portal.PortalService.UploadDocumentRequest;
import com.banking.backend.portal.PortalService.SendMessageRequest;
import com.banking.backend.portal.PortalService.PortalProfileDto;
import com.banking.backend.portal.PortalService.PortalUserDto;
import com.banking.backend.portal.PortalService.CreatePortalUserRequest;

@RestController
@RequestMapping("/api/v1/portal")
public class PortalController {

    private final PortalService service;

    public PortalController(PortalService service) {
        this.service = service;
    }

    @GetMapping("/dashboard")
    public PortalDashboardDto dashboard(@AuthenticationPrincipal AuthenticatedActor actor) {
        return service.dashboard(actor);
    }

    @GetMapping("/documents")
    public PortalDocumentsResponse listDocuments(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @RequestParam(required = false) UUID institutionId
    ) {
        return service.listDocuments(actor, institutionId);
    }

    @PostMapping("/documents")
    @ResponseStatus(HttpStatus.CREATED)
    public InstitutionDocumentEntity uploadDocument(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @Valid @RequestBody UploadDocumentRequest req
    ) {
        return service.uploadDocument(actor, req);
    }

    @PostMapping(value = "/documents/upload", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    public InstitutionDocumentEntity uploadDocumentFile(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @RequestParam("file") MultipartFile file,
            @RequestParam("title") String title,
            @RequestParam("category") String category
    ) {
        return service.uploadDocumentFile(actor, file, title, category);
    }

    @GetMapping("/documents/{id}/download")
    public ResponseEntity<Resource> downloadDocument(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @PathVariable UUID id
    ) {
        return service.downloadDocument(actor, id);
    }

    @GetMapping("/messages")
    public List<PortalMessageEntity> listMessages(@AuthenticationPrincipal AuthenticatedActor actor) {
        return service.listMessages(actor);
    }

    @PostMapping("/messages")
    @ResponseStatus(HttpStatus.CREATED)
    public PortalMessageEntity sendMessage(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @Valid @RequestBody SendMessageRequest req
    ) {
        return service.sendMessage(actor, req);
    }

    @PostMapping("/messages/{id}/read")
    public PortalMessageEntity markMessageRead(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @PathVariable UUID id
    ) {
        return service.markMessageRead(actor, id);
    }

    @PostMapping("/messages/read-all")
    public List<PortalMessageEntity> markAllRead(@AuthenticationPrincipal AuthenticatedActor actor) {
        return service.markAllRead(actor);
    }

    /**
     * Spec §11.4: Returns institution profile WITHOUT regulator-internal riskNotes or supervisoryAction.
     */
    @GetMapping("/profile")
    public PortalProfileDto profile(@AuthenticationPrincipal AuthenticatedActor actor) {
        return service.profile(actor);
    }

    @GetMapping("/users")
    public List<PortalUserDto> listUsers(@AuthenticationPrincipal AuthenticatedActor actor) {
        return service.listUsers(actor);
    }

    @PostMapping("/users")
    @ResponseStatus(HttpStatus.CREATED)
    public PortalUserDto createUser(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @Valid @RequestBody CreatePortalUserRequest req
    ) {
        return service.createUser(actor, req);
    }
}
