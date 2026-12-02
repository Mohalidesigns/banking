CREATE TABLE return_submissions (
    id                UUID PRIMARY KEY,
    reference         VARCHAR(40)  NOT NULL UNIQUE,
    return_code       VARCHAR(32)  NOT NULL,
    return_name       VARCHAR(180) NOT NULL,
    institution_id    UUID         NOT NULL REFERENCES institutions(id),
    institution_name  VARCHAR(180) NOT NULL,
    period_label      VARCHAR(32)  NOT NULL,
    due_date          DATE         NOT NULL,
    submitted_at      TIMESTAMP WITH TIME ZONE,
    status            VARCHAR(32)  NOT NULL,
    review_status     VARCHAR(32)  NOT NULL,
    version           INTEGER      NOT NULL DEFAULT 1,
    validation_status VARCHAR(32)  NOT NULL,
    file_name         VARCHAR(200),
    reviewer_notes    TEXT,
    created_at        TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at        TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE early_warning_alerts (
    id                UUID PRIMARY KEY,
    reference         VARCHAR(40)  NOT NULL UNIQUE,
    institution_id    UUID         NOT NULL REFERENCES institutions(id),
    institution_name  VARCHAR(180) NOT NULL,
    source_return_ref VARCHAR(40),
    indicator_code    VARCHAR(24)  NOT NULL,
    severity          VARCHAR(24)  NOT NULL,
    status            VARCHAR(32)  NOT NULL,
    title             VARCHAR(220) NOT NULL,
    trigger_summary   TEXT         NOT NULL,
    assigned_to_name  VARCHAR(160),
    linked_exam_ref   VARCHAR(40),
    created_at        TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at        TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE prudential_indicators (
    id              UUID PRIMARY KEY,
    code            VARCHAR(24)  NOT NULL UNIQUE,
    name            VARCHAR(160) NOT NULL,
    unit            VARCHAR(16)  NOT NULL,
    frequency       VARCHAR(32)  NOT NULL,
    formula         VARCHAR(240) NOT NULL,
    amber_threshold DECIMAL(8,2) NOT NULL,
    red_threshold   DECIMAL(8,2) NOT NULL,
    rule_version    VARCHAR(24)  NOT NULL,
    updated_at      TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE stress_test_runs (
    id               UUID PRIMARY KEY,
    reference        VARCHAR(40)  NOT NULL UNIQUE,
    scenario_name    VARCHAR(180) NOT NULL,
    institution_id   UUID         NOT NULL REFERENCES institutions(id),
    institution_name VARCHAR(180) NOT NULL,
    status           VARCHAR(32)  NOT NULL,
    baseline_car     DECIMAL(6,2) NOT NULL,
    stressed_car     DECIMAL(6,2) NOT NULL,
    baseline_lcr     DECIMAL(6,2) NOT NULL,
    stressed_lcr     DECIMAL(6,2) NOT NULL,
    run_by_name      VARCHAR(160) NOT NULL,
    reviewed_by_name VARCHAR(160),
    created_at       TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at       TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

INSERT INTO return_submissions (id, reference, return_code, return_name, institution_id, institution_name, period_label, due_date, submitted_at, status, review_status, version, validation_status, file_name) VALUES
    ('00000040-0001-4001-a040-000000000001', 'SUB-2026-0141', 'AML-01', 'Monthly AML/STR Return',            '00000001-0001-4001-a001-000000000001', 'Meridian Commercial Bank', 'Oct 2026', '2026-11-10', NULL,                   'Overdue',   'Pending',         1, 'Not Validated', NULL),
    ('00000040-0002-4002-a040-000000000002', 'SUB-2026-0143', 'CAR-01', 'Quarterly Capital Adequacy Return', '00000001-0008-4008-a001-000000000008', 'Vanguard Regional Bank',   'Q3 2026',  '2026-10-31', '2026-10-29T14:00:00Z', 'Submitted', 'Rejected',        2, 'Errors',        'VRB-CAR01-Q3.xlsx'),
    ('00000040-0003-4003-a040-000000000003', 'SUB-2026-0144', 'MPR-04', 'Monthly Liquidity Return',          '00000001-0002-4002-a001-000000000002', 'Northstar Merchant Bank',  'Oct 2026', '2026-11-15', '2026-11-14T10:30:00Z', 'Submitted', 'Accepted',        1, 'Warnings',      'NMB-MPR04-Oct26.xlsx'),
    ('00000040-0004-4004-a040-000000000004', 'SUB-2026-0145', 'QAR-02', 'Quarterly Asset Quality Return',    '00000001-0001-4001-a001-000000000001', 'Meridian Commercial Bank', 'Q3 2026',  '2026-10-31', '2026-10-30T16:15:00Z', 'Submitted', 'Awaiting Review', 1, 'Passed',        'MCB-QAR02-Q3.xlsx');

INSERT INTO early_warning_alerts (id, reference, institution_id, institution_name, source_return_ref, indicator_code, severity, status, title, trigger_summary, assigned_to_name, linked_exam_ref) VALUES
    ('00000041-0001-4001-a041-000000000001', 'EWA-2026-011', '00000001-0002-4002-a001-000000000002', 'Northstar Merchant Bank',  'SUB-2026-0144', 'LCR', 'High',     'Open',      'LCR fell to 104.2% (amber threshold 110%)', 'Two consecutive weekly liquidity readings below 110% buffer.', 'Peter Okonjo',  'EXM-2026-024'),
    ('00000041-0002-4002-a041-000000000002', 'EWA-2026-008', '00000001-0008-4008-a001-000000000008', 'Vanguard Regional Bank',   'SUB-2026-0143', 'CAR', 'Critical', 'Escalated', 'CAR 6.4% below statutory 10% minimum',      'Capital adequacy breached red threshold in Q3 2026.',          'Daniel Adeyemi', NULL),
    ('00000041-0003-4003-a041-000000000003', 'EWA-2026-013', '00000001-0001-4001-a001-000000000001', 'Meridian Commercial Bank', 'SUB-2026-0145', 'NPL', 'Medium',   'Open',      'NPL ratio rose to 6.9%',                    'Two large corporate exposures migrated to substandard.',       'Peter Okonjo',   NULL);

INSERT INTO prudential_indicators (id, code, name, unit, frequency, formula, amber_threshold, red_threshold, rule_version) VALUES
    ('00000042-0001-4001-a042-000000000001', 'CAR',   'Capital Adequacy Ratio',        '%', 'Quarterly', 'Total Regulatory Capital / RWA * 100',       12.50, 10.00, 'v2.1'),
    ('00000042-0002-4002-a042-000000000002', 'LCR',   'Liquidity Coverage Ratio',      '%', 'Monthly',   'HQLA / 30-day Net Cash Outflows * 100',    110.00, 100.00, 'v1.4'),
    ('00000042-0003-4003-a042-000000000003', 'NSFR',  'Net Stable Funding Ratio',      '%', 'Quarterly', 'Available Stable Funding / Required * 100',105.00, 100.00, 'v1.2'),
    ('00000042-0004-4004-a042-000000000004', 'NPL',   'Non-Performing Loans Ratio',    '%', 'Quarterly', 'Non-Performing Loans / Gross Loans * 100',   5.00,  8.00, 'v2.0'),
    ('00000042-0005-4005-a042-000000000005', 'CET1R', 'Common Equity Tier 1 Ratio',    '%', 'Quarterly', 'CET1 Capital / RWA * 100',                   9.00,  7.00, 'v1.1');

INSERT INTO stress_test_runs (id, reference, scenario_name, institution_id, institution_name, status, baseline_car, stressed_car, baseline_lcr, stressed_lcr, run_by_name, reviewed_by_name) VALUES
    ('00000043-0001-4001-a043-000000000001', 'RUN-2026-001', 'Severe Macro & FX Shock',     '00000001-0001-4001-a001-000000000001', 'Meridian Commercial Bank', 'Approved',  13.80, 10.40, 128.00, 106.50, 'Peter Okonjo', 'Zainab Lawal'),
    ('00000043-0002-4002-a043-000000000002', 'RUN-2026-002', '30-Day Wholesale Outflow',    '00000001-0002-4002-a001-000000000002', 'Northstar Merchant Bank',  'In Review', 15.10, 13.20, 104.20,  84.60, 'Peter Okonjo', NULL);
