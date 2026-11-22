package com.banking.backend.supervision;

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
class RiskAndPlanControllerTest {

    @Autowired
    private MockMvc mockMvc;

    private final ObjectMapper objectMapper = new ObjectMapper();

    private String login(String email) throws Exception {
        MvcResult res = mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"" + email + "\",\"password\":\"demo1234\",\"rememberDevice\":false}"))
                .andExpect(status().isOk())
                .andReturn();
        return objectMapper.readTree(res.getResponse().getContentAsString()).get("accessToken").asText();
    }

    @Test
    void riskAssessmentLifecycleEnforcesApprovalTier() throws Exception {
        String analystToken = login("aisha.yusuf@meridia-central.gov");
        String directorToken = login("amara.osei@meridia-central.gov");

        mockMvc.perform(get("/api/v1/risk-assessments/methodologies")
                        .header("Authorization", "Bearer " + analystToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(2));

        MvcResult created = mockMvc.perform(post("/api/v1/risk-assessments")
                        .header("Authorization", "Bearer " + analystToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "institutionId":"00000001-0065-4065-a001-000000000101",
                                  "year":2026,
                                  "periodStart":"2026-01-01",
                                  "periodEnd":"2026-09-30",
                                  "methodologyId":"00000020-0001-4001-a020-000000000001",
                                  "dueDate":"2026-12-15",
                                  "inherentScore":3.4,
                                  "controlScore":3.8,
                                  "supervisoryJudgement":"Access Bank Q3 risk review",
                                  "submit":true
                                }
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("In Review"))
                .andReturn();

        String raId = objectMapper.readTree(created.getResponse().getContentAsString()).get("id").asText();

        // Analyst cannot approve
        mockMvc.perform(post("/api/v1/risk-assessments/" + raId + "/approve")
                        .header("Authorization", "Bearer " + analystToken))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("FORBIDDEN_ACTION"));

        // Director approves
        mockMvc.perform(post("/api/v1/risk-assessments/" + raId + "/approve")
                        .header("Authorization", "Bearer " + directorToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("Approved"));
    }

    @Test
    void supervisoryPlansListAndApprove() throws Exception {
        String directorToken = login("amara.osei@meridia-central.gov");

        mockMvc.perform(get("/api/v1/supervisory-plans")
                        .header("Authorization", "Bearer " + directorToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(2));

        mockMvc.perform(post("/api/v1/supervisory-plans/00000022-0002-4002-a022-000000000002/approve")
                        .header("Authorization", "Bearer " + directorToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("Approved"));
    }
}
