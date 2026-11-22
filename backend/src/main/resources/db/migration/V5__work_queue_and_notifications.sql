CREATE TABLE work_queue_items (
    id               UUID PRIMARY KEY,
    title            VARCHAR(220) NOT NULL,
    item_type        VARCHAR(64)  NOT NULL,
    priority         VARCHAR(24)  NOT NULL,
    status           VARCHAR(32)  NOT NULL,
    due_date         DATE         NOT NULL,
    institution_id   UUID,
    institution_name VARCHAR(180),
    assignee_id      UUID,
    assignee_name    VARCHAR(160),
    reference_code   VARCHAR(64),
    target_route     VARCHAR(200),
    notes            TEXT,
    created_at       TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at       TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE notifications (
    id                UUID PRIMARY KEY,
    recipient_user_id UUID,
    category          VARCHAR(64)  NOT NULL,
    severity          VARCHAR(24)  NOT NULL,
    title             VARCHAR(200) NOT NULL,
    body              TEXT         NOT NULL,
    record_ref        VARCHAR(64),
    target_route      VARCHAR(200),
    is_read           BOOLEAN      NOT NULL DEFAULT FALSE,
    created_at        TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_work_queue_assignee ON work_queue_items (assignee_id);
CREATE INDEX idx_work_queue_status ON work_queue_items (status);
CREATE INDEX idx_notifications_recipient ON notifications (recipient_user_id, is_read);

INSERT INTO work_queue_items (id, title, item_type, priority, status, due_date, institution_id, institution_name, assignee_id, assignee_name, reference_code, target_route, notes) VALUES
    ('00000010-0001-4001-a010-000000000001', 'Complete AML/CFT fieldwork procedures — EXM-2026-014', 'examination-fieldwork', 'High',     'In Progress', '2026-11-28', '00000001-0001-4001-a001-000000000001', 'Meridian Commercial Bank', '5a4b3c2d-1e0f-4a98-8776-6554433221a6', 'Nkechi Balogun', 'EXM-2026-014', '/app/examinations', 'On-site AML transaction monitoring testing'),
    ('00000010-0002-4002-a010-000000000002', 'Validate overdue remediation evidence — CAP-2026-003',  'remediation-review',    'Critical', 'Pending',     '2026-11-20', '00000001-0001-4001-a001-000000000001', 'Meridian Commercial Bank', '5a4b3c2d-1e0f-4a98-8776-6554433221a4', 'Chuka Eze',      'CAP-2026-003', '/app/remediation',  'Closure validation pending'),
    ('00000010-0003-4003-a010-000000000003', 'Investigate LCR amber early warning — EWA-2026-011',   'early-warning',         'High',     'Pending',     '2026-11-24', '00000001-0002-4002-a001-000000000002', 'Northstar Merchant Bank',  '5a4b3c2d-1e0f-4a98-8776-6554433221a7', 'Peter Okonjo',   'EWA-2026-011', '/app/early-warnings','LCR 104.2% threshold review'),
    ('00000010-0004-4004-a010-000000000004', 'Review capital restoration filing — ENF-2026-002',     'enforcement-review',    'Critical', 'In Progress', '2026-11-25', '00000001-0008-4008-a001-000000000008', 'Vanguard Regional Bank',   '5a4b3c2d-1e0f-4a98-8776-6554433221ab', 'Tunde Bakare',   'ENF-2026-002', '/app/enforcement',  'Restructuring oversight');

INSERT INTO notifications (id, recipient_user_id, category, severity, title, body, record_ref, target_route, is_read) VALUES
    ('00000011-0001-4001-a011-000000000001', NULL, 'early-warning',             'warning',  'LCR Amber Alert — Northstar Merchant Bank',  'Liquidity Coverage Ratio fell to 104.2% in MPR-04.', 'EWA-2026-011', '/app/early-warnings', FALSE),
    ('00000011-0002-4002-a011-000000000002', NULL, 'corrective-action-overdue', 'critical', 'Overdue CAP — Meridian Commercial Bank',     'CAP-2026-003 AML tuning remediation is past due.', 'CAP-2026-003', '/app/remediation',    FALSE),
    ('00000011-0003-4003-a011-000000000003', NULL, 'approval-required',         'info',     'Supervisory Report Ready for Review',        'RPT-2026-014 AML examination report awaiting review.', 'RPT-2026-014', '/app/reports',     TRUE);
