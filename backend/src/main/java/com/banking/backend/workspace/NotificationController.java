package com.banking.backend.workspace;

import com.banking.backend.auth.AuthenticatedActor;
import com.banking.backend.workspace.dto.WorkspaceDtos.NotificationDto;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/notifications")
public class NotificationController {

    private final NotificationService notificationService;

    public NotificationController(NotificationService notificationService) {
        this.notificationService = notificationService;
    }

    @GetMapping
    public List<NotificationDto> list(@AuthenticationPrincipal AuthenticatedActor actor) {
        return notificationService.list(actor);
    }

    @PostMapping("/{id}/read")
    public NotificationDto markRead(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @PathVariable UUID id
    ) {
        return notificationService.markRead(actor, id);
    }

    @PostMapping("/read-all")
    public void markAllRead(@AuthenticationPrincipal AuthenticatedActor actor) {
        notificationService.markAllRead(actor);
    }
}
