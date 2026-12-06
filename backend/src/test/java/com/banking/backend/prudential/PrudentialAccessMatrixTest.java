package com.banking.backend.prudential;

import com.banking.backend.support.AccessMatrixSupport;
import org.junit.jupiter.api.Test;

import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Five-case matrix for prudential thresholds and stress tests. */
class PrudentialAccessMatrixTest extends AccessMatrixSupport {

    private static final String CAR_INDICATOR = "00000042-0001-4001-a042-000000000001";
    // Re-applies the seeded CAR thresholds so the shared H2 seed is left unchanged.
    private static final String CAR_THRESHOLDS = "{\"amberThreshold\":12.50,\"redThreshold\":10.00,\"ruleVersion\":\"v2.1\"}";

    private String stressJson() {
        return "{\"scenarioName\":\"Matrix shock\",\"institutionId\":\"" + MERIDIAN + "\",\"baselineCar\":15.2,"
                + "\"stressedCar\":11.1,\"baselineLcr\":130,\"stressedLcr\":104}";
    }

    @Test
    void thresholdUpdatesAreApprovalTierOnly() throws Exception {
        String url = "/api/v1/prudential/indicators/" + CAR_INDICATOR + "/thresholds";
        postJson(regulator("peter.okonjo"), url, CAR_THRESHOLDS).andExpect(status().isForbidden());
        postJson(meridianAdmin(), url, CAR_THRESHOLDS).andExpect(status().isForbidden());
        getAs(northstarSubmitter(), "/api/v1/prudential/indicators").andExpect(status().isForbidden());
        postJson(regulator("chuka.eze"), url, "{\"amberThreshold\":12.50}").andExpect(status().isBadRequest());
        postJson(regulator("chuka.eze"), url, CAR_THRESHOLDS).andExpect(status().isOk());
    }

    @Test
    void stressTestRunAndReviewFollowTheMatrix() throws Exception {
        String analyst = regulator("peter.okonjo");
        String teamLead = regulator("chuka.eze");

        postJson(regulator("femi.olatunji"), "/api/v1/prudential/stress-tests", stressJson()).andExpect(status().isForbidden());
        postJson(meridianAdmin(), "/api/v1/prudential/stress-tests", stressJson()).andExpect(status().isForbidden());
        postJson(analyst, "/api/v1/prudential/stress-tests", stressJson().replace("\"stressedCar\":11.1,", ""))
                .andExpect(status().isBadRequest());

        String runId = id(postJson(analyst, "/api/v1/prudential/stress-tests", stressJson())
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("In Review")));
        String review = "/api/v1/prudential/stress-tests/" + runId + "/review";

        postJson(analyst, review, "{\"decision\":\"Approved\"}").andExpect(status().isForbidden());
        postJson(teamLead, review, "{\"decision\":\"Banana\"}").andExpect(status().isBadRequest());
        postJson(teamLead, review, "{\"decision\":\"Approved\"}")
                .andExpect(status().isOk()).andExpect(jsonPath("$.status").value("Approved"));
        postJson(teamLead, review, "{\"decision\":\"Rejected\"}").andExpect(status().isConflict());
    }
}
