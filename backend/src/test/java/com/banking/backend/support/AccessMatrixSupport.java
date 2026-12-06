package com.banking.backend.support;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.ResultMatcher;

import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Shared helpers for the M1 five-case access matrices: allowed role 2xx, disallowed role 403,
 * other-institution / portal user 403 (or 404), invalid transition 409, bad payload 400.
 * Uses the dev seed users (password demo1234, db/seed-dev only).
 */
@SpringBootTest
@AutoConfigureMockMvc
public abstract class AccessMatrixSupport {

    protected static final String PASSWORD = "demo1234";
    protected static final String MERIDIAN = "00000001-0001-4001-a001-000000000001";
    protected static final String NORTHSTAR = "00000001-0002-4002-a001-000000000002";

    @Autowired
    protected MockMvc mockMvc;

    protected final ObjectMapper objectMapper = new ObjectMapper();

    protected String regulator(String user) throws Exception {
        MvcResult res = mockMvc.perform(post("/api/v1/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"" + user + "@meridia-central.gov\",\"password\":\"" + PASSWORD
                                + "\",\"rememberDevice\":false}"))
                .andExpect(status().isOk()).andReturn();
        return "Bearer " + objectMapper.readTree(res.getResponse().getContentAsString()).get("accessToken").asText();
    }

    protected String meridianAdmin() throws Exception {
        return portal("MCB-001", "grace.mbeki@meridianbank.demo");
    }

    protected String northstarSubmitter() throws Exception {
        return portal("NMB-002", "ibrahim.sani@northstarbank.demo");
    }

    protected String portal(String code, String email) throws Exception {
        MvcResult res = mockMvc.perform(post("/api/v1/auth/portal-login").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"institutionCode\":\"" + code + "\",\"email\":\"" + email + "\",\"password\":\""
                                + PASSWORD + "\"}"))
                .andExpect(status().isOk()).andReturn();
        return "Bearer " + objectMapper.readTree(res.getResponse().getContentAsString()).get("accessToken").asText();
    }

    protected ResultActions postJson(String token, String url, String json) throws Exception {
        return mockMvc.perform(post(url).header("Authorization", token)
                .contentType(MediaType.APPLICATION_JSON).content(json));
    }

    protected ResultActions postEmpty(String token, String url) throws Exception {
        return mockMvc.perform(post(url).header("Authorization", token));
    }

    protected ResultActions getAs(String token, String url) throws Exception {
        return mockMvc.perform(get(url).header("Authorization", token));
    }

    protected String id(ResultActions created) throws Exception {
        return objectMapper.readTree(created.andReturn().getResponse().getContentAsString()).get("id").asText();
    }

    protected static String unique(String prefix) {
        return prefix + "-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase();
    }

    /** Another institution's data must be either hidden (404) or refused (403), never served. */
    protected static ResultMatcher forbiddenOrNotFound() {
        return r -> assertThat(r.getResponse().getStatus()).isIn(403, 404);
    }
}
