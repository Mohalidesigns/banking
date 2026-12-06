package com.banking.backend.intelligence;

import com.banking.backend.support.AccessMatrixSupport;
import org.junit.jupiter.api.Test;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Five-case matrix for supervisory reports and the read-only intelligence views. */
class IntelligenceAccessMatrixTest extends AccessMatrixSupport {

    private static final String REPORT = "{\"title\":\"Matrix systemic note\",\"reportType\":\"Systemic Risk\","
            + "\"periodLabel\":\"Q1 2027\",\"summary\":\"Liquidity tightening across tier-2 banks\"}";

    @Test
    void reportCreateAndPublishFollowTheMatrix() throws Exception {
        String analyst = regulator("aisha.yusuf");
        String teamLead = regulator("chuka.eze");

        postJson(regulator("bimpe.adeola"), "/api/v1/intelligence/reports", REPORT).andExpect(status().isForbidden());
        postJson(meridianAdmin(), "/api/v1/intelligence/reports", REPORT).andExpect(status().isForbidden());
        postJson(analyst, "/api/v1/intelligence/reports", "{\"title\":\"x\"}").andExpect(status().isBadRequest());

        String id = id(postJson(analyst, "/api/v1/intelligence/reports", REPORT)
                .andExpect(status().isCreated()).andExpect(jsonPath("$.status").value("Draft")));
        postEmpty(analyst, "/api/v1/intelligence/reports/" + id + "/publish").andExpect(status().isForbidden());
        postEmpty(teamLead, "/api/v1/intelligence/reports/" + id + "/publish")
                .andExpect(status().isOk()).andExpect(jsonPath("$.status").value("Published"));
        postEmpty(teamLead, "/api/v1/intelligence/reports/" + id + "/publish").andExpect(status().isConflict());
    }

    @Test
    void intelligenceViewsAreRegulatorOnlyAndPaginate() throws Exception {
        String portal = northstarSubmitter();
        for (String url : new String[]{"/api/v1/intelligence/systemic-risk", "/api/v1/intelligence/peer-benchmarking",
                "/api/v1/intelligence/programmes", "/api/v1/intelligence/reports"}) {
            getAs(portal, url).andExpect(status().isForbidden());
        }
        String reader = regulator("femi.olatunji");
        getAs(reader, "/api/v1/intelligence/systemic-risk")
                .andExpect(status().isOk()).andExpect(jsonPath("$.totalInstitutions").isNumber());
        mockMvc.perform(get("/api/v1/intelligence/peer-benchmarking").param("page", "1").param("size", "2")
                        .header("Authorization", reader))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items.length()").value(2))
                .andExpect(jsonPath("$.page").value(1));
    }
}
