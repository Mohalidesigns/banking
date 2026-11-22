CREATE TABLE supervisory_teams (
    id           UUID PRIMARY KEY,
    name         VARCHAR(120) NOT NULL UNIQUE,
    department   VARCHAR(160) NOT NULL,
    lead_user_id UUID,
    lead_name    VARCHAR(160) NOT NULL,
    created_at   TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at   TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE role_permission_overrides (
    id         UUID PRIMARY KEY,
    role_key   VARCHAR(64)  NOT NULL,
    action_key VARCHAR(80)  NOT NULL,
    allowed    BOOLEAN      NOT NULL,
    updated_by VARCHAR(160) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (role_key, action_key)
);

CREATE TABLE system_settings (
    setting_key   VARCHAR(80) PRIMARY KEY,
    setting_value TEXT        NOT NULL,
    updated_by    VARCHAR(160),
    updated_at    TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

INSERT INTO supervisory_teams (id, name, department, lead_user_id, lead_name) VALUES
    ('0000000b-0001-4001-a00b-000000000001', 'Banking Supervision Team A', 'Banking Supervision Department', '5a4b3c2d-1e0f-4a98-8776-6554433221a2', 'Daniel Adeyemi'),
    ('0000000b-0002-4002-a00b-000000000002', 'Banking Supervision Team B', 'Banking Supervision Department', '5a4b3c2d-1e0f-4a98-8776-6554433221a4', 'Chuka Eze'),
    ('0000000b-0003-4003-a00b-000000000003', 'Banking Supervision Team C', 'Specialised & MFB Supervision',  '5a4b3c2d-1e0f-4a98-8776-6554433221a5', 'Fatima Bello');

INSERT INTO system_settings (setting_key, setting_value, updated_by) VALUES
    ('authority.name', 'Atheris Banking Supervision Authority', 'system'),
    ('session.idleTimeoutMinutes', '30', 'system'),
    ('mfa.requiredForRegulators', 'true', 'system');
