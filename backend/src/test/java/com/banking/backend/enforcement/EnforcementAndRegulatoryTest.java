package com.banking.backend.enforcement;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
class EnforcementAndRegulatoryTest {

    @Autowired
    private MockMvc mockMvc;

    private final ObjectMapper objectMapper = new ObjectMapper();

    private String loginRegulator(String email) throws Exception {
        MvcResult res = mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"" + email + "\",\"password\":\"demo1234\",\"rememberDevice\":false}"))
                .andExpect(status().isOk())
                .andReturn();
        return objectMapper.readTree(res.getResponse().getContentAsString()).get("accessToken").asText();
    }

    private String loginPortal() throws Exception {
        MvcResult res = mockMvc.perform(post("/api/v1/auth/portal-login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"institutionCode\":\"MCB-001\",\"email\":\"grace.mbeki@meridianbank.demo\",\"password\":\"demo1234\"}"))
                .andExpect(status().isOk())
                .andReturn();
        return objectMapper.readTree(res.getResponse().getContentAsString()).get("accessToken").asText();
    }

    @Test
    void directivesHideDraftsFromPortalAndAllowIssuedResponse() throws Exception {
        String directorToken = loginRegulator("amara.osei@meridia-central.gov");
        String portalToken = loginPortal();

        // Portal sees only Issued+ directives for MCB-001 (never Draft DIR-2026-007)
        MvcResult portalList = mockMvc.perform(get("/api/v1/enforcement/directives")
                        .header("Authorization", "Bearer " + portalToken))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode arr = objectMapper.readTree(portalList.getResponse().getContentAsString());
        assertThat(arr.size()).isGreaterThanOrEqualTo(1);
        for (JsonNode node : arr) {
            assertThat(node.get("status").asText()).isNotIn("Draft", "Under Approval");
            assertThat(node.get("institutionId").asText()).isEqualTo("00000001-0001-4001-a001-000000000001");
        }

        // Portal cannot access Draft directive directly
        mockMvc.perform(get("/api/v1/enforcement/directives/00000051-0003-4003-a051-000000000003")
                        .header("Authorization", "Bearer " + portalToken))
                .andExpect(status().isForbidden());

        // Portal acknowledges & responds to Issued DIR-2026-004
        mockMvc.perform(post("/api/v1/enforcement/directives/00000051-0001-4001-a051-000000000001/acknowledge")
                        .header("Authorization", "Bearer " + portalToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("Acknowledged"));

        mockMvc.perform(post("/api/v1/enforcement/directives/00000051-0001-4001-a051-000000000001/respond")
                        .header("Authorization", "Bearer " + portalToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"position\":\"Accepted\",\"statement\":\"Calibration underway; evidence due 1 Dec.\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("Responded"));

        // Regulator enforcement cases, sanctions & watchlist
        mockMvc.perform(get("/api/v1/enforcement/cases")
                        .header("Authorization", "Bearer " + directorToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].reference").isNotEmpty());

        mockMvc.perform(post("/api/v1/enforcement/sanctions/00000052-0002-4002-a052-000000000002/impose")
                        .header("Authorization", "Bearer " + directorToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("Imposed"));

        mockMvc.perform(get("/api/v1/enforcement/watchlist")
                        .header("Authorization", "Bearer " + directorToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].institutionName").isNotEmpty());
    }

    @Test
    void regulatoryAndSpecialistLifecycle() throws Exception {
        String directorToken = loginRegulator("amara.osei@meridia-central.gov");
        String portalToken = loginPortal();

        mockMvc.perform(get("/api/v1/regulatory/frameworks")
                        .header("Authorization", "Bearer " + directorToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].code").isNotEmpty());

        mockMvc.perform(get("/api/v1/regulatory/obligations")
                        .header("Authorization", "Bearer " + directorToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].reference").isNotEmpty());

        mockMvc.perform(post("/api/v1/regulatory/correspondence/00000062-0001-4001-a062-000000000001/acknowledge")
                        .header("Authorization", "Bearer " + portalToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("Acknowledged"));

        // Specialist supervision
        MvcResult spcRes = mockMvc.perform(post("/api/v1/specialist/assessments")
                        .header("Authorization", "Bearer " + directorToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "domain":"IT_CYBER",
                                  "institutionId":"00000001-0001-4001-a001-000000000001",
                                  "title":"Core Banking DR Failover Test",
                                  "riskRating":"Medium",
                                  "checklistSummary":"0 of 12 controls tested."
                                }
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("Planned"))
                .andReturn();

        String spcId = objectMapper.readTree(spcRes.getResponse().getContentAsString()).get("id").asText();
        mockMvc.perform(post("/api/v1/specialist/assessments/" + spcId + "/start")
                        .header("Authorization", "Bearer " + directorToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("In Progress"));
    }
}
