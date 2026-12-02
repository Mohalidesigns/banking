CREATE TABLE institution_documents (
    id               UUID PRIMARY KEY,
    reference        VARCHAR(40)  NOT NULL UNIQUE,
    institution_id   UUID         NOT NULL REFERENCES institutions(id),
    title            VARCHAR(220) NOT NULL,
    category         VARCHAR(64)  NOT NULL,
    handling_class   VARCHAR(32)  NOT NULL,
    file_name        VARCHAR(200) NOT NULL,
    uploaded_by_name VARCHAR(160) NOT NULL,
    created_at       TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at       TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE portal_messages (
    id               UUID PRIMARY KEY,
    institution_id   UUID         NOT NULL REFERENCES institutions(id),
    direction        VARCHAR(24)  NOT NULL,
    sender_name      VARCHAR(160) NOT NULL,
    recipient_unit   VARCHAR(160) NOT NULL,
    subject          VARCHAR(220) NOT NULL,
    body             TEXT         NOT NULL,
    related_ref      VARCHAR(40),
    is_read          BOOLEAN      NOT NULL DEFAULT FALSE,
    created_at       TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at       TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

INSERT INTO institution_documents (id, reference, institution_id, title, category, handling_class, file_name, uploaded_by_name) VALUES
    ('00000080-0001-4001-a080-000000000001', 'DOC-2026-001', '00000001-0001-4001-a001-000000000001', '2025 Audited Financial Statements',           'Financials',        'Official',     'MCB-AFS-2025.pdf',            'Grace Mbeki'),
    ('00000080-0002-4002-a080-000000000002', 'DOC-2026-002', '00000001-0001-4001-a001-000000000001', 'Board AML/CFT Policy & Charter 2026',         'Governance',        'Confidential', 'MCB-AML-Policy-2026.pdf',     'Grace Mbeki'),
    ('00000080-0003-4003-a080-000000000003', 'DOC-2026-003', '00000001-0001-4001-a001-000000000001', 'Internal Supervisory Risk Memo (Regulator)',  'Supervisory Memo',  'Restricted',   'CBN-MCB-Internal-Risk.pdf',   'Daniel Adeyemi'),
    ('00000080-0004-4004-a080-000000000004', 'DOC-2026-004', '00000001-0002-4002-a001-000000000002', 'Q3 2026 Contingency Funding Plan',            'Liquidity',         'Official',     'NMB-CFP-Q3-2026.pdf',         'Ibrahim Sani');

INSERT INTO portal_messages (id, institution_id, direction, sender_name, recipient_unit, subject, body, related_ref, is_read) VALUES
    ('00000081-0001-4001-a081-000000000001', '00000001-0001-4001-a001-000000000001', 'Inbound', 'Zainab Lawal (Supervision)', 'Meridian Compliance Office', 'DIR-2026-004 Milestone Reminder', 'Please ensure the AML rule calibration evidence is uploaded before 5 December 2026.', 'DIR-2026-004', FALSE),
    ('00000081-0002-4002-a081-000000000002', '00000001-0001-4001-a001-000000000001', 'Inbound', 'Daniel Adeyemi (Team Lead)', 'Meridian Compliance Office', 'Overdue Return Notice: SUB-2026-0141', 'Monthly AML/STR Return (Oct 2026) is currently overdue. Submit via the Returns portal immediately.', 'SUB-2026-0141', FALSE),
    ('00000081-0003-4003-a081-000000000003', '00000001-0002-4002-a001-000000000002', 'Inbound', 'Chuka Eze (Supervision)',    'Northstar Treasury & Risk',  'EXM-2026-024 Pre-Fieldwork Scheduling', 'Targeted Liquidity Review kicks off next week. Please confirm availability of Treasury Head.', 'EXM-2026-024', FALSE);
