CREATE TABLE enforcement_cases (
    id                   UUID PRIMARY KEY,
    reference            VARCHAR(40)  NOT NULL UNIQUE,
    institution_id       UUID         NOT NULL REFERENCES institutions(id),
    institution_name     VARCHAR(180) NOT NULL,
    title                VARCHAR(220) NOT NULL,
    severity             VARCHAR(24)  NOT NULL,
    status               VARCHAR(32)  NOT NULL,
    lead_officer_name    VARCHAR(160) NOT NULL,
    linked_directive_ref VARCHAR(40),
    linked_finding_ref   VARCHAR(40),
    summary              TEXT         NOT NULL,
    created_at           TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at           TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE regulatory_directives (
    id                         UUID PRIMARY KEY,
    reference                  VARCHAR(40)  NOT NULL UNIQUE,
    institution_id             UUID         NOT NULL REFERENCES institutions(id),
    institution_name           VARCHAR(180) NOT NULL,
    title                      VARCHAR(220) NOT NULL,
    directive_type             VARCHAR(64)  NOT NULL,
    status                     VARCHAR(32)  NOT NULL,
    severity                   VARCHAR(24)  NOT NULL,
    summary                    TEXT         NOT NULL,
    citations                  TEXT         NOT NULL,
    required_actions           TEXT         NOT NULL,
    issue_date                 DATE,
    response_deadline          DATE,
    issued_by_name             VARCHAR(160),
    acknowledged_at            TIMESTAMP WITH TIME ZONE,
    acknowledged_by_name       VARCHAR(160),
    institution_resp_position  VARCHAR(64),
    institution_resp_text      TEXT,
    responded_at               TIMESTAMP WITH TIME ZONE,
    created_at                 TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at                 TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE sanction_penalties (
    id               UUID PRIMARY KEY,
    reference        VARCHAR(40)   NOT NULL UNIQUE,
    institution_id   UUID          NOT NULL REFERENCES institutions(id),
    institution_name VARCHAR(180)  NOT NULL,
    category         VARCHAR(64)   NOT NULL,
    title            VARCHAR(220)  NOT NULL,
    amount_ngn       DECIMAL(16,2) NOT NULL DEFAULT 0.00,
    status           VARCHAR(32)   NOT NULL,
    rationale        TEXT          NOT NULL,
    imposed_at       TIMESTAMP WITH TIME ZONE,
    imposed_by_name  VARCHAR(160),
    appeal_note      TEXT,
    lifted_at        TIMESTAMP WITH TIME ZONE,
    created_at       TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at       TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE watchlist_entries (
    id               UUID PRIMARY KEY,
    institution_id   UUID         NOT NULL REFERENCES institutions(id),
    institution_name VARCHAR(180) NOT NULL,
    reason           TEXT         NOT NULL,
    tier             VARCHAR(64)  NOT NULL,
    added_by_name    VARCHAR(160) NOT NULL,
    active           BOOLEAN      NOT NULL DEFAULT TRUE,
    review_date      DATE         NOT NULL,
    created_at       TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at       TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

INSERT INTO enforcement_cases (id, reference, institution_id, institution_name, title, severity, status, lead_officer_name, linked_directive_ref, linked_finding_ref, summary) VALUES
    ('00000050-0001-4001-a050-000000000001', 'ENF-2026-002', '00000001-0008-4008-a001-000000000008', 'Vanguard Regional Bank',   'Capital Restoration & Restructuring Order', 'Critical', 'Escalated',    'Kemi Adeosun', 'DIR-2026-001', 'FND-2026-088', 'CAR breached statutory minimum; board-approved recapitalisation plan under weekly enforcement monitoring.'),
    ('00000050-0002-4002-a050-000000000002', 'ENF-2026-005', '00000001-0001-4001-a001-000000000001', 'Meridian Commercial Bank', 'Overdue AML STR Remediation Escalation',    'High',     'Under Review', 'Kemi Adeosun', 'DIR-2026-004', 'FND-2026-101', 'CAP-2026-003 exceeded target date; formal supervisory directive issued for accelerated closure.');

INSERT INTO regulatory_directives (id, reference, institution_id, institution_name, title, directive_type, status, severity, summary, citations, required_actions, issue_date, response_deadline, issued_by_name) VALUES
    ('00000051-0001-4001-a051-000000000001', 'DIR-2026-004', '00000001-0001-4001-a001-000000000001', 'Meridian Commercial Bank', 'Mandatory AML/CFT Transaction Monitoring Remediation', 'Supervisory Directive', 'Issued', 'High', 'Complete automated transaction-monitoring rule calibration and clear backlogged alerts within 30 days.', 'BOFIA 2020 §64; CBN AML/CFT Regs 2022 §18', '1. Submit calibrated rule thresholds. 2. Clear 142 legacy alerts. 3. Provide internal audit sign-off.', '2026-11-05', '2026-12-05', 'Zainab Lawal'),
    ('00000051-0002-4002-a051-000000000002', 'DIR-2026-001', '00000001-0008-4008-a001-000000000008', 'Vanguard Regional Bank',   'Capital Restoration & Dividend Moratorium',             'Capital Directive',     'Acknowledged', 'Critical', 'Maintain dividend freeze and submit bi-weekly Tier-1 capital injection milestones.', 'BOFIA 2020 §35; Prudential Guidelines §4.2', '1. Suspend dividend/bonus payouts. 2. Execute rights issue tranche 1.', '2026-10-01', '2026-11-30', 'Amara Osei'),
    ('00000051-0003-4003-a051-000000000003', 'DIR-2026-007', '00000001-0002-4002-a001-000000000002', 'Northstar Merchant Bank',  'Intraday Liquidity Buffer Restoration',                 'Liquidity Directive',   'Draft', 'Medium', 'Internal draft: restore LCR above 115% and report daily HQLA coverage.', 'Liquidity Risk Framework §7.1', 'Submit 90-day funding diversification plan.', NULL, NULL, NULL);

INSERT INTO sanction_penalties (id, reference, institution_id, institution_name, category, title, amount_ngn, status, rationale, imposed_at, imposed_by_name) VALUES
    ('00000052-0001-4001-a052-000000000001', 'SAN-2026-003', '00000001-0008-4008-a001-000000000008', 'Vanguard Regional Bank',   'Business Restriction', 'New Branch &FX Desk Suspension',           0.00,        'Imposed',  'Capital adequacy below statutory 10% threshold.', '2026-10-05T10:00:00Z', 'Amara Osei'),
    ('00000052-0002-4002-a052-000000000002', 'SAN-2026-006', '00000001-0001-4001-a001-000000000001', 'Meridian Commercial Bank', 'Monetary Penalty',     'Late AML/STR Filing Administrative Fine', 25000000.00, 'Proposed', 'Repeated late submission of Monthly AML/STR Return (SUB-2026-0141).', NULL, NULL);

INSERT INTO watchlist_entries (id, institution_id, institution_name, reason, tier, added_by_name, active, review_date) VALUES
    ('00000053-0001-4001-a053-000000000001', '00000001-0008-4008-a001-000000000008', 'Vanguard Regional Bank',   'Critical CAR breach and active restructuring', 'Restructuring',        'Amara Osei',     TRUE, '2026-12-15'),
    ('00000053-0002-4002-a053-000000000002', '00000001-0001-4001-a001-000000000001', 'Meridian Commercial Bank', 'Overdue AML CAP and elevated NPL trend',       'Enhanced Monitoring',  'Daniel Adeyemi', TRUE, '2026-12-30');
