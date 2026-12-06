package com.banking.backend.prudential;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
class PrudentialAndIntelligenceTest {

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

    @Test
    void prudentialIndicatorsStressTestsAndIntelligenceEndpoints() throws Exception {
        String directorToken = loginRegulator("amara.osei@meridia-central.gov");
        String examinerToken = loginRegulator("nkechi.balogun@meridia-central.gov");
        String analystToken = loginRegulator("peter.okonjo@meridia-central.gov");

        mockMvc.perform(get("/api/v1/prudential/indicators")
                        .header("Authorization", "Bearer " + directorToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].code").isNotEmpty());

        // Examiner cannot update prudential thresholds
        mockMvc.perform(post("/api/v1/prudential/indicators/00000042-0001-4001-a042-000000000001/thresholds")
                        .header("Authorization", "Bearer " + examinerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"amberThreshold\":13.00,\"redThreshold\":10.50,\"ruleVersion\":\"v2.2\"}"))
                .andExpect(status().isForbidden());

        // Director can update prudential thresholds
        mockMvc.perform(post("/api/v1/prudential/indicators/00000042-0001-4001-a042-000000000001/thresholds")
                        .header("Authorization", "Bearer " + directorToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"amberThreshold\":13.00,\"redThreshold\":10.50,\"ruleVersion\":\"v2.2\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.ruleVersion").value("v2.2"));

        // Create and review stress test
        MvcResult stRes = mockMvc.perform(post("/api/v1/prudential/stress-tests")
                        .header("Authorization", "Bearer " + analystToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "scenarioName":"FX Devaluation +30%",
                                  "institutionId":"00000001-0001-4001-a001-000000000001",
                                  "baselineCar":13.80,
                                  "stressedCar":11.10,
                                  "baselineLcr":128.00,
                                  "stressedLcr":109.50
                                }
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("In Review"))
                .andReturn();

        String runId = objectMapper.readTree(stRes.getResponse().getContentAsString()).get("id").asText();

        mockMvc.perform(post("/api/v1/prudential/stress-tests/" + runId + "/review")
                        .header("Authorization", "Bearer " + directorToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"decision\":\"Approved\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("Approved"));

        // Intelligence endpoints
        mockMvc.perform(get("/api/v1/intelligence/programmes")
                        .header("Authorization", "Bearer " + directorToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].code").isNotEmpty());

        mockMvc.perform(get("/api/v1/intelligence/peer-benchmarking")
                        .header("Authorization", "Bearer " + directorToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].code").isNotEmpty());

        mockMvc.perform(get("/api/v1/intelligence/systemic-risk")
                        .header("Authorization", "Bearer " + directorToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalInstitutions").isNumber());

        // Maker-checker: the analyst drafts, the director publishes
        MvcResult rptRes = mockMvc.perform(post("/api/v1/intelligence/reports")
                        .header("Authorization", "Bearer " + analystToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"Q4 Systemic Liquidity Brief\",\"reportType\":\"Thematic Brief\",\"periodLabel\":\"Q4 2026\",\"summary\":\"Summary of liquidity buffers.\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("Draft"))
                .andReturn();

        String rptId = objectMapper.readTree(rptRes.getResponse().getContentAsString()).get("id").asText();
        mockMvc.perform(post("/api/v1/intelligence/reports/" + rptId + "/publish")
                        .header("Authorization", "Bearer " + directorToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("Published"));
    }
}
