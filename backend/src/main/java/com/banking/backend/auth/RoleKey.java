package com.banking.backend.auth;

import java.util.Arrays;
import java.util.Optional;

/**
 * All 17 Spec §19 roles (14 regulator tiers + 3 institution portal roles).
 */
public enum RoleKey {
    SYSTEM_ADMINISTRATOR("system-administrator", "System Administrator", false),
    DIRECTOR_OF_SUPERVISION("director-of-supervision", "Director of Supervision", false),
    DEPUTY_DIRECTOR("deputy-director", "Deputy Director", false),
    ASSISTANT_DIRECTOR("assistant-director", "Assistant Director", false),
    SUPERVISORY_TEAM_LEAD("supervisory-team-lead", "Supervisory Team Lead", false),
    PRINCIPAL_EXAMINER("principal-examiner", "Principal Examiner", false),
    EXAMINER("examiner", "Examiner", false),
    PRUDENTIAL_ANALYST("prudential-analyst", "Prudential Analyst", false),
    RISK_ANALYST("risk-analyst", "Risk Analyst", false),
    CYBERSECURITY_SPECIALIST("cybersecurity-specialist", "Cybersecurity Specialist", false),
    AML_SPECIALIST("aml-specialist", "AML Specialist", false),
    LEGAL_ENFORCEMENT_OFFICER("legal-enforcement-officer", "Legal/Enforcement Officer", false),
    REPORT_REVIEWER("report-reviewer", "Report Reviewer", false),
    READ_ONLY_SUPERVISOR("read-only-supervisor", "Read-Only Supervisor", false),
    INSTITUTION_ADMINISTRATOR("institution-administrator", "Institution Administrator", true),
    INSTITUTION_SUBMITTER("institution-submitter", "Institution Submitter", true),
    INSTITUTION_VIEWER("institution-viewer", "Institution Viewer", true);

    private final String key;
    private final String label;
    private final boolean institutionRole;

    RoleKey(String key, String label, boolean institutionRole) {
        this.key = key;
        this.label = label;
        this.institutionRole = institutionRole;
    }

    public String getKey() {
        return key;
    }

    public String getLabel() {
        return label;
    }

    public boolean isInstitutionRole() {
        return institutionRole;
    }

    public boolean isAdminTier() {
        return this == SYSTEM_ADMINISTRATOR || this == DIRECTOR_OF_SUPERVISION;
    }

    public static Optional<RoleKey> findByKey(String key) {
        if (key == null || key.isBlank()) {
            return Optional.empty();
        }
        String trimmed = key.trim();
        return Arrays.stream(values())
                .filter(r -> r.key.equalsIgnoreCase(trimmed))
                .findFirst();
    }

    public static RoleKey fromKey(String key) {
        return findByKey(key)
                .orElseThrow(() -> new IllegalArgumentException("Unknown role key: " + key));
    }
}
