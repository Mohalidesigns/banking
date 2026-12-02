-- Scope notifications by audience/institution so regulator broadcasts never leak to portal users,
-- and track read state per user in notification_reads instead of a shared boolean column.

ALTER TABLE notifications
    ADD COLUMN audience VARCHAR(24) NOT NULL DEFAULT 'REGULATOR';

ALTER TABLE notifications
    ADD COLUMN institution_id UUID REFERENCES institutions(id) ON DELETE CASCADE;

ALTER TABLE notifications
    ADD CONSTRAINT chk_notifications_audience
    CHECK (audience IN ('REGULATOR', 'INSTITUTION', 'USER'));

UPDATE notifications
SET audience = 'USER'
WHERE recipient_user_id IS NOT NULL;

UPDATE notifications
SET audience = 'REGULATOR'
WHERE recipient_user_id IS NULL;

DROP INDEX IF EXISTS idx_notifications_recipient;

ALTER TABLE notifications
    DROP COLUMN is_read;

CREATE INDEX idx_notifications_recipient ON notifications (recipient_user_id, created_at);
CREATE INDEX idx_notifications_audience_inst ON notifications (audience, institution_id, created_at);

CREATE TABLE notification_reads (
    notification_id UUID NOT NULL REFERENCES notifications(id) ON DELETE CASCADE,
    user_id         UUID NOT NULL REFERENCES app_users(id) ON DELETE CASCADE,
    read_at         TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (notification_id, user_id)
);

CREATE INDEX idx_notification_reads_user ON notification_reads (user_id);
