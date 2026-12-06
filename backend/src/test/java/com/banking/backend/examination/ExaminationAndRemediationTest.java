package com.banking.backend.examination;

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
class ExaminationAndRemediationTest {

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
    void journeyAExaminationAndFindingLifecycle() throws Exception {
        String examinerToken = loginRegulator("nkechi.balogun@meridia-central.gov");
        String directorToken = loginRegulator("amara.osei@meridia-central.gov");
        String principalToken = loginRegulator("fatima.bello@meridia-central.gov");

        // Examiners cannot open examinations (Spec §19: create-examination is principal examiner and above)
        mockMvc.perform(post("/api/v1/examinations")
                        .header("Authorization", "Bearer " + examinerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"x\",\"institutionId\":\"00000001-0065-4065-a001-000000000101\",\"examType\":\"Targeted\",\"plannedStart\":\"2026-12-01\",\"plannedEnd\":\"2026-12-15\"}"))
                .andExpect(status().isForbidden());

        MvcResult examRes = mockMvc.perform(post("/api/v1/examinations")
                        .header("Authorization", "Bearer " + principalToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "title":"Credit Risk Review — Access Bank",
                                  "institutionId":"00000001-0065-4065-a001-000000000101",
                                  "examType":"Targeted",
                                  "plannedStart":"2026-12-01",
                                  "plannedEnd":"2026-12-15",
                                  "scopeSummary":"Loan book sampling"
                                }
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.stage").value("Planning"))
                .andReturn();

        String examId = objectMapper.readTree(examRes.getResponse().getContentAsString()).get("id").asText();

        mockMvc.perform(post("/api/v1/examinations/" + examId + "/stage")
                        .header("Authorization", "Bearer " + principalToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"stage\":\"Fieldwork\",\"status\":\"In Progress\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.stage").value("Fieldwork"));

        MvcResult fndRes = mockMvc.perform(post("/api/v1/findings")
                        .header("Authorization", "Bearer " + examinerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "examinationId":"%s",
                                  "institutionId":"00000001-0065-4065-a001-000000000101",
                                  "title":"Collateral valuation refresh delay",
                                  "institutionFacingSummary":"Three sampled commercial facilities lack annual valuation updates.",
                                  "severity":"Medium",
                                  "domain":"Credit",
                                  "dueDate":"2027-01-15"
                                }
                                """.formatted(examId)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("Under Review"))
                .andReturn();

        String fndId = objectMapper.readTree(fndRes.getResponse().getContentAsString()).get("id").asText();

        mockMvc.perform(post("/api/v1/findings/" + fndId + "/approve")
                        .header("Authorization", "Bearer " + directorToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("Confirmed"));
    }

    @Test
    void institutionCanSubmitEvidenceButNeverCloseCap() throws Exception {
        String portalToken = loginPortal();
        String directorToken = loginRegulator("amara.osei@meridia-central.gov");
        String capId = "00000032-0001-4001-a032-000000000001";

        mockMvc.perform(get("/api/v1/remediation")
                        .header("Authorization", "Bearer " + portalToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].reference").value("CAP-2026-003"));

        mockMvc.perform(post("/api/v1/remediation/" + capId + "/evidence")
                        .header("Authorization", "Bearer " + portalToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"note\":\"Uploaded back-test evidence pack\",\"progressPct\":95}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.progressPct").value(95));

        // §7.8 hard rule: institution role cannot close CAP
        mockMvc.perform(post("/api/v1/remediation/" + capId + "/close")
                        .header("Authorization", "Bearer " + portalToken))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("FORBIDDEN_ACTION"));

        // Regulator approval tier closes CAP
        mockMvc.perform(post("/api/v1/remediation/" + capId + "/close")
                        .header("Authorization", "Bearer " + directorToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("Closed"))
                .andExpect(jsonPath("$.progressPct").value(100));
    }
}
