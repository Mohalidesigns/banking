package com.banking.backend.specialist;

import com.banking.backend.support.AccessMatrixSupport;
import org.junit.jupiter.api.Test;

import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Five-case matrix for the specialist assessment lifecycle. */
class SpecialistAccessMatrixTest extends AccessMatrixSupport {

    private String assessmentJson() {
        return "{\"domain\":\"Cybersecurity\",\"institutionId\":\"" + MERIDIAN + "\",\"title\":\"Matrix cyber review\","
                + "\"riskRating\":\"High\",\"checklistSummary\":\"IAM, patching, DR\"}";
    }

    @Test
    void specialistAssessmentLifecycleFollowsTheMatrix() throws Exception {
        String principal = regulator("fatima.bello");
        String teamLead = regulator("chuka.eze");

        postJson(regulator("aisha.yusuf"), "/api/v1/specialist/assessments", assessmentJson()).andExpect(status().isForbidden());
        postJson(meridianAdmin(), "/api/v1/specialist/assessments", assessmentJson()).andExpect(status().isForbidden());
        getAs(northstarSubmitter(), "/api/v1/specialist/assessments").andExpect(status().isForbidden());
        postJson(principal, "/api/v1/specialist/assessments", "{\"domain\":\"Cybersecurity\"}").andExpect(status().isBadRequest());

        String id = id(postJson(principal, "/api/v1/specialist/assessments", assessmentJson())
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("Planned")));
        String base = "/api/v1/specialist/assessments/" + id;
        String draft = "{\"reportDraft\":\"Findings: weak MFA coverage\"}";

        postJson(principal, base + "/submit-review", draft).andExpect(status().isConflict());
        postEmpty(principal, base + "/start").andExpect(status().isOk()).andExpect(jsonPath("$.status").value("In Progress"));
        postEmpty(principal, base + "/start").andExpect(status().isConflict());
        postJson(principal, base + "/submit-review", "{\"reportDraft\":\"\"}").andExpect(status().isBadRequest());
        postJson(principal, base + "/submit-review", draft).andExpect(status().isOk());

        postEmpty(principal, base + "/issue-report").andExpect(status().isForbidden());
        postEmpty(teamLead, base + "/issue-report").andExpect(status().isOk()).andExpect(jsonPath("$.status").value("Report Issued"));
        postEmpty(teamLead, base + "/complete").andExpect(status().isOk()).andExpect(jsonPath("$.status").value("Completed"));
        postEmpty(teamLead, base + "/complete").andExpect(status().isConflict());
    }
}
