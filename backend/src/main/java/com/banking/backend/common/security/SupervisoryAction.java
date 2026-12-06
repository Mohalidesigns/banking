package com.banking.backend.common.security;

import com.banking.backend.auth.AuthenticatedActor;
import com.banking.backend.auth.RoleKey;
import com.banking.backend.common.exception.ForbiddenActionException;

import java.util.EnumSet;
import java.util.Set;

import static com.banking.backend.auth.RoleKey.*;

/**
 * Single source of truth for which regulator roles may perform each supervisory write.
 * Mirrors the Spec §19 matrix in frontend/src/config/roles.ts. System Administrator,
 * Read-Only Supervisor and Report Reviewer hold no supervisory write permissions, and
 * institution portal roles are never allowed here (portal actions are checked separately).
 */
public enum SupervisoryAction {
    CREATE_INSTITUTION("create-institution", DIRECTOR_OF_SUPERVISION, DEPUTY_DIRECTOR),
    ASSIGN_TEAM("assign-team", Groups.APPROVAL),

    CREATE_EXAMINATION("create-examination", Groups.APPROVAL, PRINCIPAL_EXAMINER),
    MANAGE_EXAMINATION_STAGE("manage-examination", Groups.APPROVAL, PRINCIPAL_EXAMINER),
    RAISE_FINDING("raise-finding", Groups.APPROVAL, PRINCIPAL_EXAMINER, EXAMINER, CYBERSECURITY_SPECIALIST, AML_SPECIALIST),
    UPLOAD_EVIDENCE("upload-evidence", Groups.APPROVAL, PRINCIPAL_EXAMINER, EXAMINER, CYBERSECURITY_SPECIALIST, AML_SPECIALIST, RISK_ANALYST),
    APPROVE_FINDING("approve-finding", Groups.APPROVAL),
    UPDATE_REMEDIATION("manage-remediation", Groups.APPROVAL, PRINCIPAL_EXAMINER, LEGAL_ENFORCEMENT_OFFICER),
    CLOSE_REMEDIATION("close-remediation", Groups.APPROVAL),

    SUBMIT_ASSESSMENT("submit-assessment", Groups.APPROVAL, PRINCIPAL_EXAMINER, RISK_ANALYST),
    APPROVE_ASSESSMENT("approve-assessment", Groups.SENIOR),
    MANAGE_PLANS("manage-plans", Groups.APPROVAL),
    APPROVE_PLANS("approve-plans", Groups.SENIOR),

    REVIEW_RETURN("approve-submission", Groups.APPROVAL),
    MANAGE_ALERTS("manage-alerts", Groups.APPROVAL, PRINCIPAL_EXAMINER, PRUDENTIAL_ANALYST, RISK_ANALYST),
    RUN_STRESS_TEST("run-stress-test", Groups.APPROVAL, PRINCIPAL_EXAMINER, PRUDENTIAL_ANALYST),
    APPROVE_PRUDENTIAL("approve-prudential", Groups.APPROVAL),
    MANAGE_THRESHOLDS("manage-indicator-thresholds", Groups.APPROVAL),

    MANAGE_FRAMEWORKS("manage-frameworks", Groups.APPROVAL, LEGAL_ENFORCEMENT_OFFICER),
    MANAGE_OBLIGATIONS("manage-obligations", Groups.APPROVAL),
    MANAGE_CORRESPONDENCE("manage-correspondence", Groups.APPROVAL, PRINCIPAL_EXAMINER, LEGAL_ENFORCEMENT_OFFICER),
    APPROVE_CORRESPONDENCE("approve-correspondence", Groups.APPROVAL),

    MANAGE_SPECIALIST("manage-specialist-assessments", Groups.APPROVAL, PRINCIPAL_EXAMINER),
    APPROVE_SPECIALIST_REPORT("approve-specialist-report", Groups.APPROVAL),

    MANAGE_ENFORCEMENT("manage-enforcement", Groups.APPROVAL, LEGAL_ENFORCEMENT_OFFICER),
    APPROVE_ENFORCEMENT("approve-enforcement", Groups.SENIOR),

    MANAGE_REPORTS("manage-reports", Groups.APPROVAL, PRINCIPAL_EXAMINER, PRUDENTIAL_ANALYST, RISK_ANALYST, LEGAL_ENFORCEMENT_OFFICER),
    APPROVE_REPORTS("approve-reports", Groups.APPROVAL),

    MANAGE_WORK_QUEUE("manage-work-queue", Groups.APPROVAL, PRINCIPAL_EXAMINER, EXAMINER);

    private static final class Groups {
        static final Set<RoleKey> APPROVAL = EnumSet.of(
                DIRECTOR_OF_SUPERVISION, DEPUTY_DIRECTOR, ASSISTANT_DIRECTOR, SUPERVISORY_TEAM_LEAD);
        static final Set<RoleKey> SENIOR = EnumSet.of(
                DIRECTOR_OF_SUPERVISION, DEPUTY_DIRECTOR, ASSISTANT_DIRECTOR);
    }

    private final String key;
    private final Set<RoleKey> allowed;

    SupervisoryAction(String key, RoleKey... roles) {
        this.key = key;
        this.allowed = roles.length == 0 ? EnumSet.noneOf(RoleKey.class) : EnumSet.of(roles[0], roles);
    }

    SupervisoryAction(String key, Set<RoleKey> group, RoleKey... extra) {
        this.key = key;
        EnumSet<RoleKey> set = EnumSet.copyOf(group);
        for (RoleKey r : extra) {
            set.add(r);
        }
        this.allowed = set;
    }

    public String key() {
        return key;
    }

    public boolean allows(RoleKey role) {
        return allowed.contains(role);
    }

    /** Throws 403 unless the actor's role may perform this action. */
    public void require(AuthenticatedActor actor) {
        if (actor == null || !allowed.contains(actor.role())) {
            String role = actor == null ? "anonymous" : actor.role().getKey();
            throw new ForbiddenActionException(key, role,
                    "Role " + role + " is not permitted to perform " + key);
        }
    }
}
