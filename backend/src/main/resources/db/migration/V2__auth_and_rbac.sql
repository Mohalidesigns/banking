CREATE TABLE jurisdictions (
    id          UUID PRIMARY KEY,
    code        VARCHAR(32)  NOT NULL UNIQUE,
    name        VARCHAR(160) NOT NULL,
    short_name  VARCHAR(64)  NOT NULL,
    currency    VARCHAR(16)  NOT NULL,
    active      BOOLEAN      NOT NULL DEFAULT TRUE,
    created_at  TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at  TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE app_users (
    id                      UUID PRIMARY KEY,
    staff_id                VARCHAR(32)  NOT NULL UNIQUE,
    full_name               VARCHAR(160) NOT NULL,
    email                   VARCHAR(180) NOT NULL UNIQUE,
    initials                VARCHAR(8)   NOT NULL,
    job_title               VARCHAR(160) NOT NULL,
    role_key                VARCHAR(64)  NOT NULL,
    password_hash           VARCHAR(120) NOT NULL,
    active                  BOOLEAN      NOT NULL DEFAULT TRUE,
    mfa_enabled             BOOLEAN      NOT NULL DEFAULT TRUE,
    portal_institution_id   UUID,
    portal_institution_code VARCHAR(32),
    portal_institution_name VARCHAR(180),
    created_at              TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at              TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE user_jurisdictions (
    user_id         UUID NOT NULL REFERENCES app_users(id) ON DELETE CASCADE,
    jurisdiction_id UUID NOT NULL REFERENCES jurisdictions(id) ON DELETE CASCADE,
    PRIMARY KEY (user_id, jurisdiction_id)
);

CREATE INDEX idx_app_users_role ON app_users (role_key);
CREATE INDEX idx_app_users_portal_code ON app_users (portal_institution_code);

-- Seed jurisdictions
INSERT INTO jurisdictions (id, code, name, short_name, currency) VALUES
    ('00000009-0001-4001-a009-000000000001', 'MBA',  'Meridia Banking Authority',          'Meridia Banking', 'NGN'),
    ('00000009-0002-4002-a009-000000000002', 'NSPA', 'National Savings & Prudential Auth', 'Savings & MFB',   'NGN'),
    ('00000009-0003-4003-a009-000000000003', 'UFC',  'Unified Financial Commission',       'Non-Interest',    'NGN');

-- Seed the 17 Spec §19 users (default dev password: "demo1234", hashed via BCrypt)
INSERT INTO app_users (id, staff_id, full_name, email, initials, job_title, role_key, password_hash, portal_institution_id, portal_institution_code, portal_institution_name) VALUES
    ('5a4b3c2d-1e0f-4a98-8776-6554433221a0', 'REG-001', 'Samuel Tunde',       'samuel.tunde@meridia-central.gov',     'ST', 'System Administrator',        'system-administrator',      '$2a$10$OZ30ak2y7/8mKY0sZ5UtpuquBj9qkMKvkJEn4nTQ3Iiavsit.yzN6', NULL, NULL, NULL),
    ('5a4b3c2d-1e0f-4a98-8776-6554433221a1', 'REG-002', 'Amara Osei',         'amara.osei@meridia-central.gov',       'AO', 'Director of Supervision',     'director-of-supervision',   '$2a$10$OZ30ak2y7/8mKY0sZ5UtpuquBj9qkMKvkJEn4nTQ3Iiavsit.yzN6', NULL, NULL, NULL),
    ('5a4b3c2d-1e0f-4a98-8776-6554433221a2', 'REG-003', 'Daniel Adeyemi',     'daniel.adeyemi@meridia-central.gov',   'DA', 'Deputy Director',             'deputy-director',           '$2a$10$OZ30ak2y7/8mKY0sZ5UtpuquBj9qkMKvkJEn4nTQ3Iiavsit.yzN6', NULL, NULL, NULL),
    ('5a4b3c2d-1e0f-4a98-8776-6554433221a3', 'REG-004', 'Zainab Lawal',       'zainab.lawal@meridia-central.gov',     'ZL', 'Assistant Director',          'assistant-director',        '$2a$10$OZ30ak2y7/8mKY0sZ5UtpuquBj9qkMKvkJEn4nTQ3Iiavsit.yzN6', NULL, NULL, NULL),
    ('5a4b3c2d-1e0f-4a98-8776-6554433221a4', 'REG-005', 'Chuka Eze',          'chuka.eze@meridia-central.gov',        'CE', 'Supervisory Team Lead',       'supervisory-team-lead',     '$2a$10$OZ30ak2y7/8mKY0sZ5UtpuquBj9qkMKvkJEn4nTQ3Iiavsit.yzN6', NULL, NULL, NULL),
    ('5a4b3c2d-1e0f-4a98-8776-6554433221a5', 'REG-006', 'Fatima Bello',       'fatima.bello@meridia-central.gov',     'FB', 'Principal Examiner',          'principal-examiner',        '$2a$10$OZ30ak2y7/8mKY0sZ5UtpuquBj9qkMKvkJEn4nTQ3Iiavsit.yzN6', NULL, NULL, NULL),
    ('5a4b3c2d-1e0f-4a98-8776-6554433221a6', 'REG-007', 'Nkechi Balogun',     'nkechi.balogun@meridia-central.gov',   'NB', 'Examiner',                    'examiner',                  '$2a$10$OZ30ak2y7/8mKY0sZ5UtpuquBj9qkMKvkJEn4nTQ3Iiavsit.yzN6', NULL, NULL, NULL),
    ('5a4b3c2d-1e0f-4a98-8776-6554433221a7', 'REG-008', 'Peter Okonjo',       'peter.okonjo@meridia-central.gov',     'PO', 'Prudential Analyst',          'prudential-analyst',        '$2a$10$OZ30ak2y7/8mKY0sZ5UtpuquBj9qkMKvkJEn4nTQ3Iiavsit.yzN6', NULL, NULL, NULL),
    ('5a4b3c2d-1e0f-4a98-8776-6554433221a8', 'REG-009', 'Aisha Yusuf',        'aisha.yusuf@meridia-central.gov',      'AY', 'Risk Analyst',                'risk-analyst',              '$2a$10$OZ30ak2y7/8mKY0sZ5UtpuquBj9qkMKvkJEn4nTQ3Iiavsit.yzN6', NULL, NULL, NULL),
    ('5a4b3c2d-1e0f-4a98-8776-6554433221a9', 'REG-010', 'Kwame Mensah',       'kwame.mensah@meridia-central.gov',     'KM', 'Cybersecurity Specialist',    'cybersecurity-specialist',  '$2a$10$OZ30ak2y7/8mKY0sZ5UtpuquBj9qkMKvkJEn4nTQ3Iiavsit.yzN6', NULL, NULL, NULL),
    ('5a4b3c2d-1e0f-4a98-8776-6554433221aa', 'REG-011', 'Hauwa Sadiq',        'hauwa.sadiq@meridia-central.gov',      'HS', 'AML Specialist',              'aml-specialist',            '$2a$10$OZ30ak2y7/8mKY0sZ5UtpuquBj9qkMKvkJEn4nTQ3Iiavsit.yzN6', NULL, NULL, NULL),
    ('5a4b3c2d-1e0f-4a98-8776-6554433221ab', 'REG-012', 'Tunde Bakare',       'tunde.bakare@meridia-central.gov',     'TB', 'Legal/Enforcement Officer',   'legal-enforcement-officer', '$2a$10$OZ30ak2y7/8mKY0sZ5UtpuquBj9qkMKvkJEn4nTQ3Iiavsit.yzN6', NULL, NULL, NULL),
    ('5a4b3c2d-1e0f-4a98-8776-6554433221ac', 'REG-013', 'Bimpe Adeola',       'bimpe.adeola@meridia-central.gov',     'BA', 'Report Reviewer',             'report-reviewer',           '$2a$10$OZ30ak2y7/8mKY0sZ5UtpuquBj9qkMKvkJEn4nTQ3Iiavsit.yzN6', NULL, NULL, NULL),
    ('5a4b3c2d-1e0f-4a98-8776-6554433221ad', 'REG-014', 'Femi Olatunji',      'femi.olatunji@meridia-central.gov',    'FO', 'Read-Only Supervisor',        'read-only-supervisor',      '$2a$10$OZ30ak2y7/8mKY0sZ5UtpuquBj9qkMKvkJEn4nTQ3Iiavsit.yzN6', NULL, NULL, NULL),
    ('5a4b3c2d-1e0f-4a98-8776-6554433221b1', 'PRT-001', 'Grace Mbeki',        'grace.mbeki@meridianbank.demo',        'GM', 'Head of Regulatory Reporting','institution-administrator', '$2a$10$OZ30ak2y7/8mKY0sZ5UtpuquBj9qkMKvkJEn4nTQ3Iiavsit.yzN6', '00000001-0001-4001-a001-000000000001', 'MCB-001', 'Meridian Commercial Bank'),
    ('5a4b3c2d-1e0f-4a98-8776-6554433221b2', 'PRT-002', 'Ibrahim Sani',       'ibrahim.sani@northstarbank.demo',      'IS', 'Compliance Officer',          'institution-submitter',     '$2a$10$OZ30ak2y7/8mKY0sZ5UtpuquBj9qkMKvkJEn4nTQ3Iiavsit.yzN6', '00000001-0002-4002-a001-000000000002', 'NMB-002', 'Northstar Merchant Bank'),
    ('0000000d-0011-4011-a00d-000000000011', 'PRT-003', 'Zara Nwosu',         'zara.nwosu@crestlinepay.demo',         'ZN', 'Finance Manager',             'institution-viewer',        '$2a$10$OZ30ak2y7/8mKY0sZ5UtpuquBj9qkMKvkJEn4nTQ3Iiavsit.yzN6', '00000001-0004-4004-a001-000000000004', 'CPB-004', 'Crestline Payment Bank');
