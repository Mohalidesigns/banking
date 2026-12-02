package com.banking.backend.portal;

import com.banking.backend.common.domain.AuditableEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;

import java.util.UUID;

@Entity
@Table(name = "portal_messages")
public class PortalMessageEntity extends AuditableEntity {

    @Column(name = "institution_id", nullable = false)
    private UUID institutionId;

    @Column(nullable = false, length = 24)
    private String direction;

    @Column(name = "sender_name", nullable = false, length = 160)
    private String senderName;

    @Column(name = "recipient_unit", nullable = false, length = 160)
    private String recipientUnit;

    @Column(nullable = false, length = 220)
    private String subject;

    @Column(nullable = false, columnDefinition = "TEXT")
    private String body;

    @Column(name = "related_ref", length = 40)
    private String relatedRef;

    @Column(name = "is_read", nullable = false)
    private boolean read;

    public UUID getInstitutionId() { return institutionId; }
    public void setInstitutionId(UUID institutionId) { this.institutionId = institutionId; }
    public String getDirection() { return direction; }
    public void setDirection(String direction) { this.direction = direction; }
    public String getSenderName() { return senderName; }
    public void setSenderName(String senderName) { this.senderName = senderName; }
    public String getRecipientUnit() { return recipientUnit; }
    public void setRecipientUnit(String recipientUnit) { this.recipientUnit = recipientUnit; }
    public String getSubject() { return subject; }
    public void setSubject(String subject) { this.subject = subject; }
    public String getBody() { return body; }
    public void setBody(String body) { this.body = body; }
    public String getRelatedRef() { return relatedRef; }
    public void setRelatedRef(String relatedRef) { this.relatedRef = relatedRef; }
    public boolean isRead() { return read; }
    public void setRead(boolean read) { this.read = read; }
}
