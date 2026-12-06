package com.banking.backend.auth;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** With enforcement on (and mfa.requiredForRegulators=true, the V3 default) un-enrolled regulators get an enrol-only token. */
@SpringBootTest(properties = "app.security.mfa-enforcement.enabled=true")
@AutoConfigureMockMvc
class MfaEnforcementTest {

    @Autowired private MockMvc mockMvc;

    @Test
    void unenrolledRegulatorGetsEnrolOnlyTokenWhilePortalUsersAreUnaffected() throws Exception {
        String body = mockMvc.perform(post("/api/v1/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"femi.olatunji@meridia-central.gov\",\"password\":\"demo1234\",\"rememberDevice\":false}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.mfaEnrollmentRequired").value(true))
                .andReturn().getResponse().getContentAsString();
        String token = "Bearer " + new ObjectMapper().readTree(body).get("accessToken").asText();

        mockMvc.perform(get("/api/v1/examinations").header("Authorization", token))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("MFA_ENROLMENT_REQUIRED"));
        mockMvc.perform(get("/api/v1/auth/me").header("Authorization", token)).andExpect(status().isOk());
        mockMvc.perform(post("/api/v1/auth/mfa/setup").header("Authorization", token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.secret").isNotEmpty());

        mockMvc.perform(post("/api/v1/auth/portal-login").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"institutionCode\":\"NMB-002\",\"email\":\"ibrahim.sani@northstarbank.demo\",\"password\":\"demo1234\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.mfaEnrollmentRequired").value(false));
    }
}
