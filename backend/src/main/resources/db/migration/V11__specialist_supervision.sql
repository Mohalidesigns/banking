CREATE TABLE specialist_assessments (
    id                   UUID PRIMARY KEY,
    reference            VARCHAR(40)  NOT NULL UNIQUE,
    domain               VARCHAR(32)  NOT NULL,
    institution_id       UUID         NOT NULL REFERENCES institutions(id),
    institution_name     VARCHAR(180) NOT NULL,
    title                VARCHAR(220) NOT NULL,
    status               VARCHAR(32)  NOT NULL,
    lead_specialist_name VARCHAR(160) NOT NULL,
    risk_rating          VARCHAR(24)  NOT NULL,
    checklist_summary    TEXT         NOT NULL,
    report_draft         TEXT,
    created_at           TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at           TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

INSERT INTO specialist_assessments (id, reference, domain, institution_id, institution_name, title, status, lead_specialist_name, risk_rating, checklist_summary, report_draft) VALUES
    ('00000070-0001-4001-a070-000000000001', 'SPC-2026-001', 'AML_CFT',             '00000001-0001-4001-a001-000000000001', 'Meridian Commercial Bank', '2026 Thematic AML/CFT Transaction Monitoring Review',   'In Progress',  'Ngozi Eze',     'High',   '12 of 18 controls tested; 2 high-severity alert-tuning gaps identified.', 'Draft thematic findings on automated STR escalation lag.'),
    ('00000070-0002-4002-a070-000000000002', 'SPC-2026-002', 'IT_CYBER',            '00000001-0004-4004-a001-000000000004', 'Crestline Payment Bank',   'Payment Switch & API Gateway Cyber Resilience Review',  'Under Review', 'Tunde Bakare',  'Medium', '16 of 16 controls tested; MFA & WAF logs verified.', 'Draft report submitted for specialist lead sign-off.'),
    ('00000070-0003-4003-a070-000000000003', 'SPC-2026-003', 'GOVERNANCE',          '00000001-0003-4003-a001-000000000003', 'Unity Non-Interest Bank',  'Board Audit & Sharia Supervisory Governance Review',    'Planned',      'Fatima Bello',  'Low',    '0 of 14 controls tested; pre-fieldwork pack sent.', NULL),
    ('00000070-0004-4004-a070-000000000004', 'SPC-2026-004', 'CONSUMER_PROTECTION', '00000001-0001-4001-a001-000000000001', 'Meridian Commercial Bank', 'Retail Fee Transparency & Complaint Turnaround Review',  'Report Issued','Daniel Adeyemi','Medium', '10 of 10 controls tested; SLA compliance at 94%.', 'Final consumer protection assessment issued to institution.');
