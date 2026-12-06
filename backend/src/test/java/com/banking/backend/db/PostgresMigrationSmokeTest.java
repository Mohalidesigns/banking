package com.banking.backend.db;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.postgresql.PostgreSQLContainer;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Runs every Flyway migration (plus the dev seed) on real PostgreSQL with ddl-auto=validate, then
 * smoke-tests login, a sequence-backed create, list/paging and refresh rotation. H2's PostgreSQL mode
 * is not a full substitute (sequences, timestamptz, constraint syntax), so this guards prod parity.
 * Skipped when Docker is unavailable; CI runs it in the "Backend on PostgreSQL" job (tag "postgres").
 */
@Tag("postgres")
@Testcontainers(disabledWithoutDocker = true)
@SpringBootTest(properties = {
        "spring.jpa.hibernate.ddl-auto=validate",
        "spring.flyway.locations=classpath:db/migration,classpath:db/seed-dev"
})
@AutoConfigureMockMvc
class PostgresMigrationSmokeTest {

    @Container
    @ServiceConnection
    static final PostgreSQLContainer POSTGRES = new PostgreSQLContainer("postgres:16-alpine");

    @Autowired private Flyway flyway;
    @Autowired private JdbcTemplate jdbc;
    @Autowired private MockMvc mockMvc;

    private final ObjectMapper json = new ObjectMapper();

    @Test
    void allMigrationsApplyAndTheApiWorksOnPostgres() throws Exception {
        assertThat(jdbc.queryForObject("select version()", String.class)).startsWith("PostgreSQL");
        assertThat(flyway.info().pending()).isEmpty();
        assertThat(Integer.parseInt(flyway.info().current().getVersion().getVersion())).isGreaterThanOrEqualTo(21);

        JsonNode session = json.readTree(mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"fatima.bello@meridia-central.gov\",\"password\":\"demo1234\",\"rememberDevice\":false}"))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString());
        String bearer = "Bearer " + session.get("accessToken").asText();

        mockMvc.perform(post("/api/v1/examinations").header("Authorization", bearer)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"PG smoke\",\"institutionId\":\"00000001-0001-4001-a001-000000000001\","
                                + "\"examType\":\"Targeted\",\"plannedStart\":\"2027-01-10\",\"plannedEnd\":\"2027-01-24\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.reference").value(org.hamcrest.Matchers.matchesPattern("EXM-\\d{4}-\\d{4,}")));

        mockMvc.perform(get("/api/v1/examinations").header("Authorization", bearer))
                .andExpect(status().isOk()).andExpect(jsonPath("$").isArray());
        mockMvc.perform(get("/api/v1/examinations").param("page", "1").param("size", "5").header("Authorization", bearer))
                .andExpect(status().isOk()).andExpect(jsonPath("$.items").isArray());
        mockMvc.perform(get("/api/v1/dashboard/summary").header("Authorization", bearer)).andExpect(status().isOk());
        mockMvc.perform(get("/api/v1/search").param("q", "meridian").header("Authorization", bearer))
                .andExpect(status().isOk());
        mockMvc.perform(post("/api/v1/auth/refresh").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"refreshToken\":\"" + session.get("refreshToken").asText() + "\"}"))
                .andExpect(status().isOk());
    }
}
