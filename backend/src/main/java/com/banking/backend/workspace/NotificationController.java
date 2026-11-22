package com.banking.backend.workspace;

import com.banking.backend.auth.AuthenticatedActor;
import com.banking.backend.common.exception.ResourceNotFoundException;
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

    private final NotificationRepository repository;

    public NotificationController(NotificationRepository repository) {
        this.repository = repository;
    }

    @GetMapping
    public List<NotificationEntity> list(@AuthenticationPrincipal AuthenticatedActor actor) {
        return repository.findByRecipientUserIdIsNullOrRecipientUserIdOrderByCreatedAtDesc(actor.userId());
    }

    @PostMapping("/{id}/read")
    public NotificationEntity markRead(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @PathVariable UUID id
    ) {
        NotificationEntity n = repository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Notification not found: " + id));
        n.setRead(true);
        return repository.save(n);
    }

    @PostMapping("/read-all")
    public void markAllRead(@AuthenticationPrincipal AuthenticatedActor actor) {
        List<NotificationEntity> items = repository
                .findByRecipientUserIdIsNullOrRecipientUserIdOrderByCreatedAtDesc(actor.userId());
        items.forEach(n -> n.setRead(true));
        repository.saveAll(items);
    }
}
