CREATE TABLE platform_audit_log (
    id              UUID PRIMARY KEY,
    correlation_id  VARCHAR(64)  NOT NULL,
    actor_id        VARCHAR(64),
    actor_name      VARCHAR(160),
    actor_role      VARCHAR(64),
    action          VARCHAR(100) NOT NULL,
    target_type     VARCHAR(80)  NOT NULL,
    target_id       VARCHAR(80),
    outcome         VARCHAR(32)  NOT NULL,
    detail          TEXT,
    occurred_at     TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_platform_audit_occurred ON platform_audit_log (occurred_at DESC);
CREATE INDEX idx_platform_audit_actor ON platform_audit_log (actor_id);
