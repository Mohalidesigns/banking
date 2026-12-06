package com.banking.backend.common.api;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import static org.hamcrest.Matchers.lessThanOrEqualTo;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
class PaginationTest {

    @Autowired
    private MockMvc mockMvc;

    private String token() throws Exception {
        MvcResult res = mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"amara.osei@meridia-central.gov\",\"password\":\"demo1234\",\"rememberDevice\":false}"))
                .andExpect(status().isOk()).andReturn();
        return new ObjectMapper().readTree(res.getResponse().getContentAsString()).get("accessToken").asText();
    }

    @Test
    void listWithoutParamsKeepsArrayShapeAndWithParamsReturnsEnvelope() throws Exception {
        String t = token();
        mockMvc.perform(get("/api/v1/examinations").header("Authorization", "Bearer " + t))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$").isArray());
        mockMvc.perform(get("/api/v1/examinations").param("page", "1").param("size", "2")
                        .header("Authorization", "Bearer " + t))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items").isArray())
                .andExpect(jsonPath("$.items.length()").value(lessThanOrEqualTo(2)))
                .andExpect(jsonPath("$.page").value(1))
                .andExpect(jsonPath("$.pageSize").value(2))
                .andExpect(jsonPath("$.total").isNumber())
                .andExpect(jsonPath("$.totalPages").isNumber());
        mockMvc.perform(get("/api/v1/examinations").param("size", "0").header("Authorization", "Bearer " + t))
                .andExpect(status().isBadRequest());
    }

    @Test
    void evidenceListNeverExposesStoragePath() throws Exception {
        mockMvc.perform(get("/api/v1/evidence").header("Authorization", "Bearer " + token()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[*].storagePath").isEmpty());
    }
}
