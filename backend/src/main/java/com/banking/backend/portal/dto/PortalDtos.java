package com.banking.backend.portal.dto;

import com.banking.backend.portal.InstitutionDocumentEntity;
import com.banking.backend.portal.PortalMessageEntity;
import java.time.Instant;
import java.util.UUID;

/** Response DTOs mirroring the entity JSON field names (storage paths are never exposed). */
public final class PortalDtos {

    private PortalDtos() {
    }

    public record InstitutionDocumentDto(
            UUID id,
            Instant createdAt,
            UUID createdBy,
            Instant updatedAt,
            String reference,
            UUID institutionId,
            String title,
            String category,
            String handlingClass,
            String fileName,
            String uploadedByName
    ) {
        public static InstitutionDocumentDto from(InstitutionDocumentEntity e) {
            return new InstitutionDocumentDto(
                    e.getId(),
                    e.getCreatedAt(),
                    e.getCreatedBy(),
                    e.getUpdatedAt(),
                    e.getReference(),
                    e.getInstitutionId(),
                    e.getTitle(),
                    e.getCategory(),
                    e.getHandlingClass(),
                    e.getFileName(),
                    e.getUploadedByName()
            );
        }
    }

    public record PortalMessageDto(
            UUID id,
            Instant createdAt,
            UUID createdBy,
            Instant updatedAt,
            UUID institutionId,
            String direction,
            String senderName,
            String recipientUnit,
            String subject,
            String body,
            String relatedRef,
            boolean read
    ) {
        public static PortalMessageDto from(PortalMessageEntity e) {
            return new PortalMessageDto(
                    e.getId(),
                    e.getCreatedAt(),
                    e.getCreatedBy(),
                    e.getUpdatedAt(),
                    e.getInstitutionId(),
                    e.getDirection(),
                    e.getSenderName(),
                    e.getRecipientUnit(),
                    e.getSubject(),
                    e.getBody(),
                    e.getRelatedRef(),
                    e.isRead()
            );
        }
    }
}
