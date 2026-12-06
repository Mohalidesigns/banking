package com.banking.backend.enforcement;

import com.banking.backend.support.AccessMatrixSupport;
import org.junit.jupiter.api.Test;

import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Five-case matrix for enforcement cases, sanctions, watchlist and directive visibility. */
class EnforcementAccessMatrixTest extends AccessMatrixSupport {

    private static final String MERIDIAN_DIRECTIVE = "00000051-0001-4001-a051-000000000001";

    @Test
    void casesAreManagedByApprovalTierAndLegal() throws Exception {
        String legal = regulator("tunde.bakare");
        String caseJson = "{\"institutionId\":\"" + MERIDIAN + "\",\"title\":\"Matrix case\",\"severity\":\"High\","
                + "\"summary\":\"Repeated AML breaches\"}";

        postJson(regulator("peter.okonjo"), "/api/v1/enforcement/cases", caseJson).andExpect(status().isForbidden());
        postJson(meridianAdmin(), "/api/v1/enforcement/cases", caseJson).andExpect(status().isForbidden());
        getAs(northstarSubmitter(), "/api/v1/enforcement/cases").andExpect(status().isForbidden());
        postJson(legal, "/api/v1/enforcement/cases", "{\"title\":\"x\"}").andExpect(status().isBadRequest());

        String caseId = id(postJson(legal, "/api/v1/enforcement/cases", caseJson)
                .andExpect(status().isCreated()).andExpect(jsonPath("$.status").value("Open")));
        postJson(legal, "/api/v1/enforcement/cases/" + caseId + "/status", "{\"status\":\"Banana\"}")
                .andExpect(status().isBadRequest());
        postJson(legal, "/api/v1/enforcement/cases/" + caseId + "/status", "{\"status\":\"Investigation\"}")
                .andExpect(status().isOk());
    }

    @Test
    void sanctionsNeedSeniorApprovalAndValidTransitions() throws Exception {
        String legal = regulator("tunde.bakare");
        String director = regulator("amara.osei");
        String sanctionJson = "{\"institutionId\":\"" + MERIDIAN + "\",\"category\":\"Monetary Penalty\","
                + "\"title\":\"Matrix penalty\",\"amountNgn\":5000000,\"rationale\":\"Late returns\"}";

        postJson(legal, "/api/v1/enforcement/sanctions", sanctionJson.replace("5000000", "-5")).andExpect(status().isBadRequest());
        String id = id(postJson(legal, "/api/v1/enforcement/sanctions", sanctionJson)
                .andExpect(status().isCreated()).andExpect(jsonPath("$.status").value("Proposed")));
        String base = "/api/v1/enforcement/sanctions/" + id;

        postJson(legal, base + "/appeal", "{\"note\":\"Too early\"}").andExpect(status().isConflict());
        postEmpty(legal, base + "/impose").andExpect(status().isForbidden());
        postEmpty(regulator("chuka.eze"), base + "/impose").andExpect(status().isForbidden());
        postEmpty(director, base + "/impose").andExpect(status().isOk()).andExpect(jsonPath("$.status").value("Imposed"));
        postEmpty(director, base + "/impose").andExpect(status().isConflict());
        postEmpty(director, base + "/lift").andExpect(status().isOk()).andExpect(jsonPath("$.status").value("Lifted"));
        postJson(legal, base + "/appeal", "{\"note\":\"After lift\"}").andExpect(status().isConflict());
        getAs(meridianAdmin(), "/api/v1/enforcement/sanctions").andExpect(status().isForbidden());
    }

    @Test
    void watchlistAndDirectiveVisibility() throws Exception {
        String legal = regulator("tunde.bakare");
        postJson(regulator("aisha.yusuf"), "/api/v1/enforcement/watchlist",
                "{\"institutionId\":\"" + NORTHSTAR + "\",\"tier\":\"Enhanced\",\"reason\":\"x\",\"reviewDate\":\"2027-03-01\"}")
                .andExpect(status().isForbidden());
        postJson(legal, "/api/v1/enforcement/watchlist",
                "{\"institutionId\":\"" + NORTHSTAR + "\",\"tier\":\"Enhanced\",\"reason\":\"x\"}")
                .andExpect(status().isBadRequest());
        // Another institution's directive is never served to a portal user
        getAs(northstarSubmitter(), "/api/v1/enforcement/directives/" + MERIDIAN_DIRECTIVE).andExpect(forbiddenOrNotFound());
        getAs(legal, "/api/v1/enforcement/directives/" + MERIDIAN_DIRECTIVE).andExpect(status().isOk());
    }
}
