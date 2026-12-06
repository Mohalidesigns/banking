-- M1: index foreign-key and filter columns, add missing foreign keys, and make email
-- uniqueness case-insensitive. Written to run on PostgreSQL and on H2 (MODE=PostgreSQL).

-- Institution-scoped lookups (PostgreSQL does not index FK columns automatically)
CREATE INDEX idx_risk_assessments_inst_status   ON risk_assessments (institution_id, status);
CREATE INDEX idx_risk_assessments_methodology   ON risk_assessments (methodology_id);
CREATE INDEX idx_supervisory_plans_jurisdiction ON supervisory_plans (jurisdiction_id, status);
CREATE INDEX idx_examinations_inst_status       ON examinations (institution_id, status);
CREATE INDEX idx_findings_inst_status           ON supervisory_findings (institution_id, status);
CREATE INDEX idx_findings_examination           ON supervisory_findings (examination_id);
CREATE INDEX idx_caps_inst_status               ON corrective_action_plans (institution_id, status);
CREATE INDEX idx_caps_finding                   ON corrective_action_plans (finding_id);
CREATE INDEX idx_evidence_institution           ON evidence_items (institution_id);
CREATE INDEX idx_evidence_examination           ON evidence_items (examination_id);
CREATE INDEX idx_evidence_finding               ON evidence_items (finding_id);
CREATE INDEX idx_evidence_cap                   ON evidence_items (cap_id);
CREATE INDEX idx_returns_inst_status            ON return_submissions (institution_id, status);
CREATE INDEX idx_alerts_inst_status             ON early_warning_alerts (institution_id, status);
CREATE INDEX idx_stress_runs_inst_status        ON stress_test_runs (institution_id, status);
CREATE INDEX idx_enforcement_cases_inst_status  ON enforcement_cases (institution_id, status);
CREATE INDEX idx_directives_inst_status         ON regulatory_directives (institution_id, status);
CREATE INDEX idx_sanctions_inst_status          ON sanction_penalties (institution_id, status);
CREATE INDEX idx_watchlist_institution          ON watchlist_entries (institution_id);
CREATE INDEX idx_obligations_framework          ON regulatory_obligations (framework_id);
CREATE INDEX idx_correspondence_inst_status     ON correspondence_items (institution_id, status);
CREATE INDEX idx_specialist_inst_status         ON specialist_assessments (institution_id, status);
CREATE INDEX idx_institution_documents_inst     ON institution_documents (institution_id);
CREATE INDEX idx_portal_messages_inst_read      ON portal_messages (institution_id, is_read);
CREATE INDEX idx_work_queue_institution         ON work_queue_items (institution_id);
CREATE INDEX idx_institutions_team              ON institutions (team_id);
CREATE INDEX idx_institutions_lead_supervisor   ON institutions (lead_supervisor_id);
CREATE INDEX idx_app_users_portal_institution   ON app_users (portal_institution_id);
CREATE INDEX idx_user_jurisdictions_jurisdiction ON user_jurisdictions (jurisdiction_id);

-- Missing foreign keys to non-user tables
ALTER TABLE evidence_items ADD CONSTRAINT fk_evidence_examination
    FOREIGN KEY (examination_id) REFERENCES examinations (id);
ALTER TABLE evidence_items ADD CONSTRAINT fk_evidence_finding
    FOREIGN KEY (finding_id) REFERENCES supervisory_findings (id);
ALTER TABLE evidence_items ADD CONSTRAINT fk_evidence_cap
    FOREIGN KEY (cap_id) REFERENCES corrective_action_plans (id);
ALTER TABLE work_queue_items ADD CONSTRAINT fk_work_queue_institution
    FOREIGN KEY (institution_id) REFERENCES institutions (id);
ALTER TABLE institutions ADD CONSTRAINT fk_institutions_team
    FOREIGN KEY (team_id) REFERENCES supervisory_teams (id);
-- Foreign keys to app_users (work_queue_items.assignee_id, notifications.recipient_user_id,
-- institutions.lead_supervisor_id) are deferred: the demo users they reference are seeded by the
-- dev-only repeatable migration, which runs after versioned migrations, so the constraint cannot
-- be added here without breaking dev seed data. See WORKPLAN.md Track 1.

-- Case-insensitive email uniqueness: the app stores emails lower-cased; enforce that in the schema
-- so the existing UNIQUE(email) constraint is effectively case-insensitive.
UPDATE app_users SET email = LOWER(email) WHERE email <> LOWER(email);
ALTER TABLE app_users ADD CONSTRAINT ck_app_users_email_lowercase CHECK (email = LOWER(email));
