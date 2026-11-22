CREATE TABLE examinations (
    id                 UUID PRIMARY KEY,
    reference          VARCHAR(40)  NOT NULL UNIQUE,
    title              VARCHAR(220) NOT NULL,
    institution_id     UUID         NOT NULL REFERENCES institutions(id),
    institution_name   VARCHAR(180) NOT NULL,
    exam_type          VARCHAR(64)  NOT NULL,
    stage              VARCHAR(32)  NOT NULL,
    status             VARCHAR(32)  NOT NULL,
    lead_examiner_name VARCHAR(160) NOT NULL,
    planned_start      DATE         NOT NULL,
    planned_end        DATE         NOT NULL,
    scope_summary      TEXT,
    created_at         TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at         TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE supervisory_findings (
    id                         UUID PRIMARY KEY,
    reference                  VARCHAR(40)  NOT NULL UNIQUE,
    examination_id             UUID         REFERENCES examinations(id),
    examination_ref            VARCHAR(40),
    institution_id             UUID         NOT NULL REFERENCES institutions(id),
    institution_name           VARCHAR(180) NOT NULL,
    title                      VARCHAR(220) NOT NULL,
    institution_facing_summary TEXT         NOT NULL,
    five_cs_json               TEXT         NOT NULL,
    severity                   VARCHAR(24)  NOT NULL,
    domain                     VARCHAR(64)  NOT NULL,
    status                     VARCHAR(32)  NOT NULL,
    raised_by_name             VARCHAR(160) NOT NULL,
    due_date                   DATE         NOT NULL,
    created_at                 TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at                 TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE corrective_action_plans (
    id               UUID PRIMARY KEY,
    reference        VARCHAR(40)  NOT NULL UNIQUE,
    finding_id       UUID         REFERENCES supervisory_findings(id),
    finding_ref      VARCHAR(40),
    institution_id   UUID         NOT NULL REFERENCES institutions(id),
    institution_name VARCHAR(180) NOT NULL,
    title            VARCHAR(220) NOT NULL,
    status           VARCHAR(32)  NOT NULL,
    progress_pct     INTEGER      NOT NULL DEFAULT 0,
    due_date         DATE         NOT NULL,
    owner_name       VARCHAR(160) NOT NULL,
    evidence_notes   TEXT,
    closed_by_name   VARCHAR(160),
    closed_at        TIMESTAMP WITH TIME ZONE,
    created_at       TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at       TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE evidence_items (
    id              UUID PRIMARY KEY,
    reference       VARCHAR(40)  NOT NULL UNIQUE,
    institution_id  UUID         NOT NULL REFERENCES institutions(id),
    examination_id  UUID,
    finding_id      UUID,
    cap_id          UUID,
    title           VARCHAR(220) NOT NULL,
    category        VARCHAR(64)  NOT NULL,
    confidentiality VARCHAR(32)  NOT NULL,
    review_status   VARCHAR(32)  NOT NULL,
    uploaded_by     VARCHAR(160) NOT NULL,
    uploaded_at     TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

INSERT INTO examinations (id, reference, title, institution_id, institution_name, exam_type, stage, status, lead_examiner_name, planned_start, planned_end, scope_summary) VALUES
    ('00000030-0001-4001-a030-000000000001', 'EXM-2026-014', 'AML/CFT Thematic Examination — Meridian',       '00000001-0001-4001-a001-000000000001', 'Meridian Commercial Bank', 'Thematic',  'Fieldwork', 'In Progress', 'Chuka Eze',    '2026-11-03', '2026-12-10', 'Transaction monitoring, STR timeliness and CDD refresh.'),
    ('00000030-0002-4002-a030-000000000002', 'EXM-2026-021', 'Corporate Governance Examination — Unity',       '00000001-0003-4003-a001-000000000003', 'Unity Non-Interest Bank',  'Full Scope','Planning',  'Scheduled',   'Fatima Bello', '2026-12-01', '2026-12-20', 'Board oversight and Shariah governance controls.'),
    ('00000030-0003-4003-a030-000000000003', 'EXM-2026-024', 'Targeted Liquidity Review — Northstar',          '00000001-0002-4002-a001-000000000002', 'Northstar Merchant Bank',  'Targeted',  'Planning',  'In Progress', 'Peter Okonjo', '2026-11-22', '2026-12-05', 'Triggered by EWA-2026-011 (LCR 104.2%).');

INSERT INTO supervisory_findings (id, reference, examination_id, examination_ref, institution_id, institution_name, title, institution_facing_summary, five_cs_json, severity, domain, status, raised_by_name, due_date) VALUES
    ('00000031-0001-4001-a031-000000000001', 'FND-2026-101', '00000030-0001-4001-a030-000000000001', 'EXM-2026-014', '00000001-0001-4001-a001-000000000001', 'Meridian Commercial Bank', 'AML transaction monitoring gaps',       'Transaction monitoring rules miss structured deposits below threshold.', '{"condition":"Thresholds uncalibrated"}', 'High',     'AML/CFT',    'Remediation In Progress', 'Hauwa Sadiq',   '2026-11-10'),
    ('00000031-0002-4002-a031-000000000002', 'FND-2026-107', '00000030-0001-4001-a030-000000000001', 'EXM-2026-014', '00000001-0001-4001-a001-000000000001', 'Meridian Commercial Bank', 'Customer due diligence refresh backlog','Periodic CDD refresh overdue for 2,300 high-risk customers.',         '{"condition":"2,300 overdue"}',          'High',     'AML/CFT',    'Under Review',            'Hauwa Sadiq',   '2026-12-15'),
    ('00000031-0003-4003-a031-000000000003', 'FND-2026-118', '00000030-0002-4002-a030-000000000002', 'EXM-2026-021', '00000001-0003-4003-a001-000000000003', 'Unity Non-Interest Bank',  'Board committee charter update needed', 'Risk committee charter omits annual independence attestation.',         '{"condition":"Charter gap"}',            'Medium',   'Governance', 'Confirmed',               'Fatima Bello',  '2026-12-20');

INSERT INTO corrective_action_plans (id, reference, finding_id, finding_ref, institution_id, institution_name, title, status, progress_pct, due_date, owner_name, evidence_notes) VALUES
    ('00000032-0001-4001-a032-000000000001', 'CAP-2026-003', '00000031-0001-4001-a031-000000000001', 'FND-2026-101', '00000001-0001-4001-a001-000000000001', 'Meridian Commercial Bank', 'Deploy re-tuned AML rules & STR back-test', 'Overdue',     65, '2026-11-02', 'Grace Mbeki',  'Rule tuning deployed; back-test pack in progress.'),
    ('00000032-0002-4002-a032-000000000002', 'CAP-2026-002', NULL,                                  'FND-2026-087', '00000001-0002-4002-a001-000000000002', 'Northstar Merchant Bank',  'Automate daily LCR return cut-off feed',    'In Progress', 80, '2026-11-28', 'Ibrahim Sani', 'Treasury feed automated; parallel run active.');

INSERT INTO evidence_items (id, reference, institution_id, examination_id, finding_id, cap_id, title, category, confidentiality, review_status, uploaded_by) VALUES
    ('00000033-0001-4001-a033-000000000001', 'EVD-2026-001', '00000001-0001-4001-a001-000000000001', '00000030-0001-4001-a030-000000000001', '00000031-0001-4001-a031-000000000001', '00000032-0001-4001-a032-000000000001', 'AML Rule Tuning Sign-Off Minutes.pdf', 'Remediation Evidence', 'Confidential', 'Pending Review', 'Grace Mbeki');
