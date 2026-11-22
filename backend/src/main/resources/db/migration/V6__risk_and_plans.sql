CREATE TABLE assessment_methodologies (
    id           UUID PRIMARY KEY,
    code         VARCHAR(40)  NOT NULL UNIQUE,
    name         VARCHAR(160) NOT NULL,
    version      VARCHAR(24)  NOT NULL,
    status       VARCHAR(24)  NOT NULL,
    scoring_note TEXT         NOT NULL,
    created_at   TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE risk_assessments (
    id                    UUID PRIMARY KEY,
    reference             VARCHAR(40)  NOT NULL UNIQUE,
    institution_id        UUID         NOT NULL REFERENCES institutions(id),
    institution_name      VARCHAR(180) NOT NULL,
    assessment_year       INTEGER      NOT NULL,
    period_start          DATE         NOT NULL,
    period_end            DATE         NOT NULL,
    methodology_id        UUID         NOT NULL REFERENCES assessment_methodologies(id),
    methodology_name      VARCHAR(160) NOT NULL,
    status                VARCHAR(32)  NOT NULL,
    inherent_score        DECIMAL(4,2) NOT NULL,
    control_score         DECIMAL(4,2) NOT NULL,
    composite_score       DECIMAL(4,2) NOT NULL,
    overall_risk          VARCHAR(24)  NOT NULL,
    supervisory_intensity VARCHAR(32)  NOT NULL,
    assessed_by_name      VARCHAR(160) NOT NULL,
    reviewer_name         VARCHAR(160),
    due_date              DATE         NOT NULL,
    supervisory_judgement TEXT,
    category_scores_json  TEXT         NOT NULL,
    approval_trail_json   TEXT         NOT NULL,
    created_at            TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at            TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE supervisory_plans (
    id                    UUID PRIMARY KEY,
    reference             VARCHAR(40)  NOT NULL UNIQUE,
    name                  VARCHAR(200) NOT NULL,
    plan_year             INTEGER      NOT NULL,
    cycle                 VARCHAR(32)  NOT NULL,
    quarter               VARCHAR(16),
    jurisdiction_id       UUID         NOT NULL REFERENCES jurisdictions(id),
    lead_name             VARCHAR(160) NOT NULL,
    status                VARCHAR(32)  NOT NULL,
    coverage_note         TEXT,
    institution_ids_json  TEXT         NOT NULL,
    activities_json       TEXT         NOT NULL,
    approval_trail_json   TEXT         NOT NULL,
    created_at            TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at            TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

INSERT INTO assessment_methodologies (id, code, name, version, status, scoring_note) VALUES
    ('00000020-0001-4001-a020-000000000001', 'METH-CAMELS-2026', 'CAMELS Risk-Based Supervisory Methodology', 'v2.4', 'Approved', 'Residual = max(1, round((inherent * 0.65) + ((6 - control) * 0.35))).'),
    ('00000020-0002-4002-a020-000000000002', 'METH-PSB-2026',    'Payment & MFB Digital Risk Methodology',      'v1.3', 'Approved', 'Weights cyber, operational resilience and float-liquidity controls at 60%.');

INSERT INTO risk_assessments (
    id, reference, institution_id, institution_name, assessment_year, period_start, period_end,
    methodology_id, methodology_name, status, inherent_score, control_score, composite_score,
    overall_risk, supervisory_intensity, assessed_by_name, reviewer_name, due_date,
    supervisory_judgement, category_scores_json, approval_trail_json
) VALUES
    ('00000021-0001-4001-a021-000000000001', 'RA-2026-001', '00000001-0001-4001-a001-000000000001', 'Meridian Commercial Bank', 2026, '2026-01-01', '2026-09-30', '00000020-0001-4001-a020-000000000001', 'CAMELS Risk-Based Supervisory Methodology', 'In Review', 3.80, 2.50, 3.60, 'High',     'Enhanced',   'Aisha Yusuf',   'Chuka Eze',    '2026-11-30', 'Elevated AML/CFT inherent risk and overdue CAP-2026-003.', '[]', '[]'),
    ('00000021-0002-4002-a021-000000000002', 'RA-2026-002', '00000001-0002-4002-a001-000000000002', 'Northstar Merchant Bank',  2026, '2026-01-01', '2026-09-30', '00000020-0001-4001-a020-000000000001', 'CAMELS Risk-Based Supervisory Methodology', 'Approved',  2.90, 3.20, 2.80, 'Medium',   'Elevated',   'Aisha Yusuf',   'Zainab Lawal', '2026-10-15', 'Liquidity coverage trend requires targeted follow-up.',   '[]', '[]'),
    ('00000021-0003-4003-a021-000000000003', 'RA-2026-003', '00000001-0008-4008-a001-000000000008', 'Vanguard Regional Bank',   2026, '2026-01-01', '2026-09-30', '00000020-0001-4001-a020-000000000001', 'CAMELS Risk-Based Supervisory Methodology', 'Approved',  4.60, 1.40, 4.70, 'Critical', 'Intensive',  'Daniel Adeyemi','Amara Osei',   '2026-09-20', 'Critical capital and NPL breaches under ENF-2026-002.',  '[]', '[]'),
    ('00000021-0004-4004-a021-000000000004', 'RA-2026-004', '00000001-0065-4065-a001-000000000101', 'Access Bank',              2026, '2026-01-01', '2026-09-30', '00000020-0001-4001-a020-000000000001', 'CAMELS Risk-Based Supervisory Methodology', 'Approved',  2.20, 4.10, 1.90, 'Low',      'Standard',   'Aisha Yusuf',   'Zainab Lawal', '2026-10-30', 'Strong capital buffers and well-managed risk controls.', '[]', '[]');

INSERT INTO supervisory_plans (
    id, reference, name, plan_year, cycle, quarter, jurisdiction_id, lead_name, status, coverage_note,
    institution_ids_json, activities_json, approval_trail_json
) VALUES
    ('00000022-0001-4001-a022-000000000001', 'PLAN-2026-ANNUAL', '2026 Annual Banking Supervision Plan', 2026, 'Annual', NULL, '00000009-0001-4001-a009-000000000001', 'Daniel Adeyemi', 'Approved',  'Full coverage of Tier 1 commercial banks, merchant banks and watchlist institutions.', '["00000001-0001-4001-a001-000000000001","00000001-0002-4002-a001-000000000002","00000001-0065-4065-a001-000000000101"]', '[]', '[]'),
    ('00000022-0002-4002-a022-000000000002', 'PLAN-2026-Q4',     'Q4 2026 Thematic & Targeted Plan',   2026, 'Quarterly', 'Q4', '00000009-0001-4001-a009-000000000001', 'Chuka Eze', 'In Review', 'Targeted AML, cyber resilience and liquidity reviews.', '["00000001-0001-4001-a001-000000000001","00000001-0004-4004-a001-000000000004"]', '[]', '[]');
