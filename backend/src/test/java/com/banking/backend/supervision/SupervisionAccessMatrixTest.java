package com.banking.backend.supervision;

import com.banking.backend.support.AccessMatrixSupport;
import org.junit.jupiter.api.Test;

import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Five-case matrix for risk assessments and supervisory plans. */
class SupervisionAccessMatrixTest extends AccessMatrixSupport {

    private static final String CAMELS = "00000020-0001-4001-a020-000000000001";
    private static final String MBA = "00000009-0001-4001-a009-000000000001";

    private String assessmentJson(String score) {
        return "{\"institutionId\":\"" + MERIDIAN + "\",\"year\":2027,\"periodStart\":\"2027-01-01\","
                + "\"periodEnd\":\"2027-06-30\",\"methodologyId\":\"" + CAMELS + "\",\"dueDate\":\"2027-07-31\","
                + "\"inherentScore\":" + score + ",\"controlScore\":3,\"supervisoryJudgement\":\"Matrix\",\"submit\":false}";
    }

    private String planJson(String name) {
        return "{\"name\":\"" + name + "\",\"year\":2027,\"cycle\":\"Annual\",\"quarter\":\"Q1\","
                + "\"jurisdictionId\":\"" + MBA + "\",\"coverageNote\":\"Matrix\",\"submit\":false}";
    }

    @Test
    void riskAssessmentLifecycleFollowsTheMatrix() throws Exception {
        String analyst = regulator("aisha.yusuf");
        String director = regulator("amara.osei");

        postJson(regulator("femi.olatunji"), "/api/v1/risk-assessments", assessmentJson("3")).andExpect(status().isForbidden());
        postJson(meridianAdmin(), "/api/v1/risk-assessments", assessmentJson("3")).andExpect(status().isForbidden());
        getAs(northstarSubmitter(), "/api/v1/risk-assessments").andExpect(status().isForbidden());
        postJson(analyst, "/api/v1/risk-assessments", assessmentJson("9")).andExpect(status().isBadRequest());
        postJson(analyst, "/api/v1/risk-assessments", "{\"institutionId\":\"" + MERIDIAN + "\"}")
                .andExpect(status().isBadRequest());

        String raId = id(postJson(analyst, "/api/v1/risk-assessments", assessmentJson("3"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("In Progress")));

        // Cannot approve before it is submitted
        postEmpty(director, "/api/v1/risk-assessments/" + raId + "/approve").andExpect(status().isConflict());
        postEmpty(analyst, "/api/v1/risk-assessments/" + raId + "/submit")
                .andExpect(status().isOk()).andExpect(jsonPath("$.status").value("In Review"));
        postEmpty(analyst, "/api/v1/risk-assessments/" + raId + "/submit").andExpect(status().isConflict());

        // Team lead is not in the senior approval tier
        postEmpty(regulator("chuka.eze"), "/api/v1/risk-assessments/" + raId + "/approve").andExpect(status().isForbidden());
        postEmpty(director, "/api/v1/risk-assessments/" + raId + "/approve")
                .andExpect(status().isOk()).andExpect(jsonPath("$.status").value("Approved"));
        postEmpty(director, "/api/v1/risk-assessments/" + raId + "/approve").andExpect(status().isConflict());
        postEmpty(director, "/api/v1/risk-assessments/" + raId + "/return").andExpect(status().isConflict());
    }

    @Test
    void supervisoryPlanSubmitAndApproveFollowTheMatrix() throws Exception {
        String teamLead = regulator("chuka.eze");

        postJson(regulator("fatima.bello"), "/api/v1/supervisory-plans", planJson("Refused")).andExpect(status().isForbidden());
        postJson(meridianAdmin(), "/api/v1/supervisory-plans", planJson("Refused")).andExpect(status().isForbidden());
        getAs(northstarSubmitter(), "/api/v1/supervisory-plans").andExpect(status().isForbidden());
        postJson(teamLead, "/api/v1/supervisory-plans", "{\"year\":2027,\"cycle\":\"Annual\"}").andExpect(status().isBadRequest());

        String planId = id(postJson(teamLead, "/api/v1/supervisory-plans", planJson(unique("Matrix plan")))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("Draft")));

        postEmpty(regulator("nkechi.balogun"), "/api/v1/supervisory-plans/" + planId + "/submit").andExpect(status().isForbidden());
        postEmpty(regulator("zainab.lawal"), "/api/v1/supervisory-plans/" + planId + "/approve").andExpect(status().isConflict());
        postEmpty(teamLead, "/api/v1/supervisory-plans/" + planId + "/submit")
                .andExpect(status().isOk()).andExpect(jsonPath("$.status").value("In Review"));
        postEmpty(teamLead, "/api/v1/supervisory-plans/" + planId + "/submit").andExpect(status().isConflict());

        postEmpty(teamLead, "/api/v1/supervisory-plans/" + planId + "/approve").andExpect(status().isForbidden());
        postEmpty(regulator("zainab.lawal"), "/api/v1/supervisory-plans/" + planId + "/approve")
                .andExpect(status().isOk()).andExpect(jsonPath("$.status").value("Approved"));
        postEmpty(regulator("zainab.lawal"), "/api/v1/supervisory-plans/" + planId + "/approve").andExpect(status().isConflict());
    }
}
