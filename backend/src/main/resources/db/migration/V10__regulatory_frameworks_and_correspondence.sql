CREATE TABLE regulatory_frameworks (
    id             UUID PRIMARY KEY,
    code           VARCHAR(32)  NOT NULL UNIQUE,
    title          VARCHAR(200) NOT NULL,
    category       VARCHAR(64)  NOT NULL,
    authority      VARCHAR(120) NOT NULL,
    effective_date DATE         NOT NULL,
    status         VARCHAR(32)  NOT NULL,
    summary        TEXT         NOT NULL,
    created_at     TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at     TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE regulatory_obligations (
    id                    UUID PRIMARY KEY,
    reference             VARCHAR(40)  NOT NULL UNIQUE,
    framework_id          UUID         NOT NULL REFERENCES regulatory_frameworks(id),
    framework_code        VARCHAR(32)  NOT NULL,
    title                 VARCHAR(220) NOT NULL,
    frequency             VARCHAR(32)  NOT NULL,
    applicable_categories VARCHAR(200) NOT NULL,
    compliance_status     VARCHAR(32)  NOT NULL,
    owner_team            VARCHAR(120) NOT NULL,
    next_due_date         DATE         NOT NULL,
    created_at            TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at            TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE correspondence_items (
    id               UUID PRIMARY KEY,
    reference        VARCHAR(40)  NOT NULL UNIQUE,
    institution_id   UUID         NOT NULL REFERENCES institutions(id),
    institution_name VARCHAR(180) NOT NULL,
    direction        VARCHAR(24)  NOT NULL,
    kind             VARCHAR(48)  NOT NULL,
    subject          VARCHAR(220) NOT NULL,
    body             TEXT         NOT NULL,
    status           VARCHAR(32)  NOT NULL,
    related_ref      VARCHAR(40),
    due_date         DATE,
    issued_by_name   VARCHAR(160),
    acknowledged_at  TIMESTAMP WITH TIME ZONE,
    response_text    TEXT,
    responded_at     TIMESTAMP WITH TIME ZONE,
    created_at       TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at       TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

INSERT INTO regulatory_frameworks (id, code, title, category, authority, effective_date, status, summary) VALUES
    ('00000060-0001-4001-a060-000000000001', 'BOFIA-2020',  'Banks and Other Financial Institutions Act 2020', 'Primary Legislation',  'Federal Republic of Nigeria / CBN', '2020-11-12', 'Active', 'Core statutory framework governing bank licensing, prudential supervision, and resolution.'),
    ('00000060-0002-4002-a060-000000000002', 'CBN-AML-2022', 'CBN AML/CFT/CPF Regulations 2022',               'Financial Crime',      'Central Bank of Nigeria',           '2022-05-19', 'Active', 'Risk-based AML/CFT compliance, KYC/CDD, PEP screening, and STR reporting obligations.'),
    ('00000060-0003-4003-a060-000000000003', 'CBN-CYB-2018', 'Risk-Based Cybersecurity Framework & Guidelines', 'Operational & Cyber',  'Central Bank of Nigeria',           '2018-06-25', 'Active', 'Minimum cybersecurity governance, SOC monitoring, and incident notification standards for DMBs and PSBs.');

INSERT INTO regulatory_obligations (id, reference, framework_id, framework_code, title, frequency, applicable_categories, compliance_status, owner_team, next_due_date) VALUES
    ('00000061-0001-4001-a061-000000000001', 'OBL-2026-001', '00000060-0001-4001-a060-000000000001', 'BOFIA-2020',   'Quarterly Capital Adequacy & Liquidity Returns', 'Quarterly', 'Commercial Bank, Merchant Bank', 'Monitored', 'Banking Supervision Team A', '2026-12-31'),
    ('00000061-0002-4002-a061-000000000002', 'OBL-2026-002', '00000060-0002-4002-a060-000000000002', 'CBN-AML-2022', 'Monthly AML/CFT Suspicious Transaction Summary', 'Monthly',   'All Licensed Institutions',      'At Risk',   'AML/CFT Supervision Unit',   '2026-11-30'),
    ('00000061-0003-4003-a061-000000000003', 'OBL-2026-003', '00000060-0003-4003-a060-000000000003', 'CBN-CYB-2018', 'Annual Cyber Resilience Self-Assessment',        'Annual',    'Commercial Bank, Payment Service Bank', 'Compliant', 'IT & Cyber Risk Unit', '2027-01-31');

INSERT INTO correspondence_items (id, reference, institution_id, institution_name, direction, kind, subject, body, status, related_ref, due_date, issued_by_name) VALUES
    ('00000062-0001-4001-a062-000000000001', 'COR-2026-011', '00000001-0001-4001-a001-000000000001', 'Meridian Commercial Bank', 'Outbound', 'Examination Notice',  'Notice of Thematic AML/CFT Examination (EXM-2026-014)', 'Please prepare board AML committee minutes, STR logs, and transaction monitoring rule documentation ahead of fieldwork.', 'Issued',      'EXM-2026-014', '2026-11-25', 'Daniel Adeyemi'),
    ('00000062-0002-4002-a062-000000000002', 'COR-2026-014', '00000001-0002-4002-a001-000000000002', 'Northstar Merchant Bank',  'Outbound', 'Information Request', 'Intraday Liquidity & Top-20 Depositor Concentration Schedule', 'Provide daily HQLA breakdown and top-20 wholesale depositor maturity ladder for October 2026.', 'Issued',      'EXM-2026-024', '2026-11-28', 'Chuka Eze'),
    ('00000062-0003-4003-a062-000000000003', 'COR-2026-016', '00000001-0001-4001-a001-000000000001', 'Meridian Commercial Bank', 'Outbound', 'Formal Letter',       'Supervisory Expectations on Overdue CAP-2026-003', 'The Authority notes CAP-2026-003 remains open past target date and requires immediate remediation evidence.', 'Acknowledged','CAP-2026-003', '2026-12-01', 'Zainab Lawal');
