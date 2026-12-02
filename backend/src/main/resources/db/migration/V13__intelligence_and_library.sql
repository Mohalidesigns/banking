CREATE TABLE examination_programmes (
    id              UUID PRIMARY KEY,
    code            VARCHAR(32)  NOT NULL UNIQUE,
    title           VARCHAR(200) NOT NULL,
    exam_type       VARCHAR(48)  NOT NULL,
    domain          VARCHAR(48)  NOT NULL,
    version         VARCHAR(16)  NOT NULL,
    status          VARCHAR(32)  NOT NULL,
    procedure_count INTEGER      NOT NULL,
    description     TEXT         NOT NULL,
    updated_at      TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE supervisory_reports (
    id           UUID PRIMARY KEY,
    reference    VARCHAR(40)  NOT NULL UNIQUE,
    title        VARCHAR(220) NOT NULL,
    report_type  VARCHAR(64)  NOT NULL,
    period_label VARCHAR(32)  NOT NULL,
    status       VARCHAR(32)  NOT NULL,
    author_name  VARCHAR(160) NOT NULL,
    published_at TIMESTAMP WITH TIME ZONE,
    summary      TEXT         NOT NULL,
    created_at   TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at   TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

INSERT INTO examination_programmes (id, code, title, exam_type, domain, version, status, procedure_count, description) VALUES
    ('00000090-0001-4001-a090-000000000001', 'PRG-AML-01', 'Thematic AML/CFT & Transaction Monitoring Programme', 'Thematic',   'AML_CFT',    'v3.2', 'Published', 18, 'Standardised procedures for STR quality, sanctions screening, and rule calibration testing.'),
    ('00000090-0002-4002-a090-000000000002', 'PRG-LIQ-02', 'Targeted Liquidity & Treasury Stress Programme',      'Targeted',   'Prudential', 'v2.4', 'Published', 14, 'Assesses HQLA eligibility, intraday liquidity, and wholesale funding concentration.'),
    ('00000090-0003-4003-a090-000000000003', 'PRG-CYB-01', 'Cyber Resilience & Payment Switch Programme',         'Specialist', 'IT_CYBER',   'v2.1', 'Published', 16, 'Tests payment gateway segmentation, incident response, and privileged access controls.');

INSERT INTO supervisory_reports (id, reference, title, report_type, period_label, status, author_name, published_at, summary) VALUES
    ('00000091-0001-4001-a091-000000000001', 'RPT-2026-Q3', 'Q3 2026 Banking Sector Stability & Prudential Brief', 'Sector Stability', 'Q3 2026', 'Published', 'Prudential Analytics Unit', '2026-10-20T12:00:00Z', 'Industry CAR averaged 14.2%, LCR at 124.5%, with 1 institution on Watch and 1 in Restructuring.'),
    ('00000091-0002-4002-a091-000000000002', 'RPT-2026-AML','2026 Thematic AML/CFT Compliance Trends',             'Thematic Brief',   '2026 YTD','Draft',     'Ngozi Eze',                 NULL,                   'Consolidates findings across Tier-1 commercial banks and payment service banks.');
