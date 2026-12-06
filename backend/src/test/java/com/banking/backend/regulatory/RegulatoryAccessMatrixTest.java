package com.banking.backend.regulatory;

import com.banking.backend.support.AccessMatrixSupport;
import org.junit.jupiter.api.Test;

import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Five-case matrix for frameworks and correspondence (incl. the portal side). */
class RegulatoryAccessMatrixTest extends AccessMatrixSupport {

    private String frameworkJson(String code) {
        return "{\"code\":\"" + code + "\",\"title\":\"Matrix framework\",\"category\":\"Prudential\","
                + "\"authority\":\"MBA\",\"effectiveDate\":\"2027-01-01\",\"summary\":\"Matrix\"}";
    }

    private String correspondenceJson() {
        return "{\"institutionId\":\"" + MERIDIAN + "\",\"kind\":\"Information Request\",\"subject\":\"Matrix\","
                + "\"body\":\"Please provide the Q4 liquidity pack\",\"dueDate\":\"2027-02-01\"}";
    }

    @Test
    void frameworksAreManagedByApprovalTierAndLegal() throws Exception {
        postJson(regulator("peter.okonjo"), "/api/v1/regulatory/frameworks", frameworkJson(unique("FW")))
                .andExpect(status().isForbidden());
        postJson(meridianAdmin(), "/api/v1/regulatory/frameworks", frameworkJson(unique("FW")))
                .andExpect(status().isForbidden());
        postJson(regulator("tunde.bakare"), "/api/v1/regulatory/frameworks", "{\"code\":\"X\"}")
                .andExpect(status().isBadRequest());
        postJson(regulator("tunde.bakare"), "/api/v1/regulatory/frameworks", frameworkJson(unique("FW")))
                .andExpect(status().isCreated());
    }

    @Test
    void correspondenceIssueAcknowledgeAndRespondFollowTheMatrix() throws Exception {
        String principal = regulator("fatima.bello");
        String teamLead = regulator("chuka.eze");
        String meridian = meridianAdmin();

        postJson(regulator("nkechi.balogun"), "/api/v1/regulatory/correspondence", correspondenceJson())
                .andExpect(status().isForbidden());
        postJson(principal, "/api/v1/regulatory/correspondence", "{\"institutionId\":\"" + MERIDIAN + "\"}")
                .andExpect(status().isBadRequest());
        String corId = id(postJson(principal, "/api/v1/regulatory/correspondence", correspondenceJson())
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("Draft")));
        String base = "/api/v1/regulatory/correspondence/" + corId;

        // Draft is not yet issued to the institution
        postEmpty(meridian, base + "/acknowledge").andExpect(status().isConflict());
        postEmpty(principal, base + "/issue").andExpect(status().isForbidden());
        postEmpty(teamLead, base + "/issue").andExpect(status().isOk()).andExpect(jsonPath("$.status").value("Issued"));
        postEmpty(teamLead, base + "/issue").andExpect(status().isConflict());

        postEmpty(northstarSubmitter(), base + "/acknowledge").andExpect(forbiddenOrNotFound());
        postJson(northstarSubmitter(), base + "/respond", "{\"responseText\":\"Not ours\"}").andExpect(forbiddenOrNotFound());
        postEmpty(principal, base + "/acknowledge").andExpect(status().isForbidden());
        postEmpty(meridian, base + "/acknowledge").andExpect(status().isOk());
        postEmpty(meridian, base + "/acknowledge").andExpect(status().isConflict());
        postJson(meridian, base + "/respond", "{\"responseText\":\"\"}").andExpect(status().isBadRequest());
        postJson(meridian, base + "/respond", "{\"responseText\":\"Pack attached\"}").andExpect(status().isOk());
    }
}
