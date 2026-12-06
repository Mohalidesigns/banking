-- M1: sequence-backed business references (replaces count()+N) and optimistic locking.
-- Sequences start at 1000 so they never collide with seeded/demo references (all < 1000).

CREATE SEQUENCE IF NOT EXISTS examination_ref_seq START WITH 1000 INCREMENT BY 1;
CREATE SEQUENCE IF NOT EXISTS finding_ref_seq START WITH 1000 INCREMENT BY 1;
CREATE SEQUENCE IF NOT EXISTS evidence_ref_seq START WITH 1000 INCREMENT BY 1;
CREATE SEQUENCE IF NOT EXISTS plan_ref_seq START WITH 1000 INCREMENT BY 1;
CREATE SEQUENCE IF NOT EXISTS risk_assessment_ref_seq START WITH 1000 INCREMENT BY 1;
CREATE SEQUENCE IF NOT EXISTS specialist_ref_seq START WITH 1000 INCREMENT BY 1;
CREATE SEQUENCE IF NOT EXISTS enforcement_case_ref_seq START WITH 1000 INCREMENT BY 1;
CREATE SEQUENCE IF NOT EXISTS directive_ref_seq START WITH 1000 INCREMENT BY 1;
CREATE SEQUENCE IF NOT EXISTS sanction_ref_seq START WITH 1000 INCREMENT BY 1;
CREATE SEQUENCE IF NOT EXISTS correspondence_ref_seq START WITH 1000 INCREMENT BY 1;
CREATE SEQUENCE IF NOT EXISTS report_ref_seq START WITH 1000 INCREMENT BY 1;
CREATE SEQUENCE IF NOT EXISTS stress_test_ref_seq START WITH 1000 INCREMENT BY 1;
CREATE SEQUENCE IF NOT EXISTS document_ref_seq START WITH 1000 INCREMENT BY 1;
CREATE SEQUENCE IF NOT EXISTS staff_id_seq START WITH 1000 INCREMENT BY 1;

-- lock_version (not 'version': return_submissions already has a business 'version' column).
ALTER TABLE examinations ADD COLUMN lock_version BIGINT NOT NULL DEFAULT 0;
ALTER TABLE supervisory_findings ADD COLUMN lock_version BIGINT NOT NULL DEFAULT 0;
ALTER TABLE corrective_action_plans ADD COLUMN lock_version BIGINT NOT NULL DEFAULT 0;
ALTER TABLE evidence_items ADD COLUMN lock_version BIGINT NOT NULL DEFAULT 0;
ALTER TABLE risk_assessments ADD COLUMN lock_version BIGINT NOT NULL DEFAULT 0;
ALTER TABLE supervisory_plans ADD COLUMN lock_version BIGINT NOT NULL DEFAULT 0;
ALTER TABLE return_submissions ADD COLUMN lock_version BIGINT NOT NULL DEFAULT 0;
ALTER TABLE early_warning_alerts ADD COLUMN lock_version BIGINT NOT NULL DEFAULT 0;
ALTER TABLE stress_test_runs ADD COLUMN lock_version BIGINT NOT NULL DEFAULT 0;
ALTER TABLE correspondence_items ADD COLUMN lock_version BIGINT NOT NULL DEFAULT 0;
ALTER TABLE regulatory_obligations ADD COLUMN lock_version BIGINT NOT NULL DEFAULT 0;
ALTER TABLE specialist_assessments ADD COLUMN lock_version BIGINT NOT NULL DEFAULT 0;
ALTER TABLE enforcement_cases ADD COLUMN lock_version BIGINT NOT NULL DEFAULT 0;
ALTER TABLE regulatory_directives ADD COLUMN lock_version BIGINT NOT NULL DEFAULT 0;
ALTER TABLE sanction_penalties ADD COLUMN lock_version BIGINT NOT NULL DEFAULT 0;
ALTER TABLE supervisory_reports ADD COLUMN lock_version BIGINT NOT NULL DEFAULT 0;
ALTER TABLE work_queue_items ADD COLUMN lock_version BIGINT NOT NULL DEFAULT 0;
