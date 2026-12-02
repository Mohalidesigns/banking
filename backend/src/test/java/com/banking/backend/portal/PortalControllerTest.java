package com.banking.backend.portal;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import static org.hamcrest.Matchers.hasProperty;
import static org.hamcrest.Matchers.not;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@TestPropertySource(properties = {
        "app.mail.enabled=false",
        "app.storage.dir=${java.io.tmpdir}/atheris-reg-test-uploads"
})
class PortalControllerTest {

    @Autowired
    private MockMvc mockMvc;

    private final ObjectMapper objectMapper = new ObjectMapper();

    private String loginPortal() throws Exception {
        MvcResult res = mockMvc.perform(post("/api/v1/auth/portal-login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"institutionCode\":\"MCB-001\",\"email\":\"grace.mbeki@meridianbank.demo\",\"password\":\"demo1234\"}"))
                .andExpect(status().isOk())
                .andReturn();
        return objectMapper.readTree(res.getResponse().getContentAsString()).get("accessToken").asText();
    }

    @Test
    void portalDashboardDocumentsMessagesProfileAndUsers() throws Exception {
        String portalToken = loginPortal();

        mockMvc.perform(get("/api/v1/portal/dashboard")
                        .header("Authorization", "Bearer " + portalToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.institutionCode").value("MCB-001"))
                .andExpect(jsonPath("$.unreadMessages").isNumber());

        // Restricted document (DOC-2026-003) is withheld and counted
        mockMvc.perform(get("/api/v1/portal/documents")
                        .header("Authorization", "Bearer " + portalToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.withheldRestrictedCount").value(1));

        // Upload document
        mockMvc.perform(post("/api/v1/portal/documents")
                        .header("Authorization", "Bearer " + portalToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"AML Calibration Evidence\",\"category\":\"Compliance\",\"fileName\":\"MCB-AML-Calib.pdf\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.handlingClass").value("Official"));

        // Send message
        mockMvc.perform(post("/api/v1/portal/messages")
                        .header("Authorization", "Bearer " + portalToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"recipientUnit\":\"Banking Supervision Team A\",\"subject\":\"RE: DIR-2026-004\",\"body\":\"Evidence pack uploaded.\",\"relatedRef\":\"DIR-2026-004\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.direction").value("Outbound"));

        // Profile does not leak regulator-internal fields
        mockMvc.perform(get("/api/v1/portal/profile")
                        .header("Authorization", "Bearer " + portalToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.code").value("MCB-001"))
                .andExpect(jsonPath("$.riskNotes").doesNotExist());

        // Provision portal user
        mockMvc.perform(post("/api/v1/portal/users")
                        .header("Authorization", "Bearer " + portalToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"fullName\":\"Tunde Balogun\",\"email\":\"tunde.balogun@meridianbank.demo\",\"roleKey\":\"institution-submitter\",\"jobTitle\":\"Compliance Analyst\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.roleKey").value("institution-submitter"));
    }
}
