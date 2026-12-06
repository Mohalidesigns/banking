package com.banking.backend.common.reference;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

import java.time.Clock;
import java.time.Year;

/**
 * Collision-free business references backed by database sequences (V20). Replaces the old
 * {@code repository.count() + N} scheme, which raced under concurrency and reused numbers after deletes.
 */
@Component
public class ReferenceGenerator {

    /** Sequence names are fixed here (never user input), so concatenating them into SQL is safe. */
    public enum Ref {
        EXAMINATION("EXM", "examination_ref_seq"),
        FINDING("FND", "finding_ref_seq"),
        EVIDENCE("EVD", "evidence_ref_seq"),
        PLAN("PLAN", "plan_ref_seq"),
        RISK_ASSESSMENT("RA", "risk_assessment_ref_seq"),
        SPECIALIST("SPC", "specialist_ref_seq"),
        ENFORCEMENT_CASE("ENF", "enforcement_case_ref_seq"),
        DIRECTIVE("DIR", "directive_ref_seq"),
        SANCTION("SAN", "sanction_ref_seq"),
        CORRESPONDENCE("COR", "correspondence_ref_seq"),
        REPORT("RPT", "report_ref_seq"),
        STRESS_TEST("RUN", "stress_test_ref_seq"),
        DOCUMENT("DOC", "document_ref_seq");

        private final String prefix;
        private final String sequence;

        Ref(String prefix, String sequence) {
            this.prefix = prefix;
            this.sequence = sequence;
        }
    }

    private final JdbcTemplate jdbc;
    private final Clock clock;

    @Autowired
    public ReferenceGenerator(JdbcTemplate jdbc) {
        this(jdbc, Clock.systemUTC());
    }

    ReferenceGenerator(JdbcTemplate jdbc, Clock clock) {
        this.jdbc = jdbc;
        this.clock = clock;
    }

    /** e.g. {@code EXM-2026-1001}, using the current year. */
    public String next(Ref ref) {
        return next(ref, Year.now(clock).getValue());
    }

    /** e.g. {@code PLAN-2027-1001} for records that carry their own year. */
    public String next(Ref ref, int year) {
        return ref.prefix + "-" + year + "-" + String.format("%04d", nextval(ref.sequence));
    }

    /** Regulator staff ids, e.g. {@code REG-1001}. */
    public String nextStaffId() {
        return "REG-" + nextval("staff_id_seq");
    }

    private long nextval(String sequence) {
        Long value = jdbc.queryForObject("select nextval('" + sequence + "')", Long.class);
        if (value == null) {
            throw new IllegalStateException("Sequence " + sequence + " returned no value");
        }
        return value;
    }
}
