package com.banking.backend.workspace;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.util.UUID;

import static org.hamcrest.Matchers.greaterThanOrEqualTo;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
class WorkspaceControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private NotificationRepository notificationRepository;

    private final ObjectMapper objectMapper = new ObjectMapper();

    private String loginRegulator(String email) throws Exception {
        MvcResult res = mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"" + email + "\",\"password\":\"demo1234\",\"rememberDevice\":false}"))
                .andExpect(status().isOk())
                .andReturn();
        return objectMapper.readTree(res.getResponse().getContentAsString()).get("accessToken").asText();
    }

    private String loginPortal(String code, String email) throws Exception {
        MvcResult res = mockMvc.perform(post("/api/v1/auth/portal-login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"institutionCode\":\"" + code + "\",\"email\":\"" + email + "\",\"password\":\"demo1234\"}"))
                .andExpect(status().isOk())
                .andReturn();
        return objectMapper.readTree(res.getResponse().getContentAsString()).get("accessToken").asText();
    }

    @Test
    void dashboardSearchWorkQueueAndNotificationsWorkEndToEnd() throws Exception {
        String directorToken = loginRegulator("amara.osei@meridia-central.gov");
        String examinerToken = loginRegulator("nkechi.balogun@meridia-central.gov");

        mockMvc.perform(get("/api/v1/dashboard/summary")
                        .header("Authorization", "Bearer " + directorToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalInstitutions").value(greaterThanOrEqualTo(49)))
                .andExpect(jsonPath("$.riskDistribution.Critical").value(1));

        mockMvc.perform(get("/api/v1/search")
                        .param("q", "Zenith")
                        .header("Authorization", "Bearer " + directorToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].title").value("Zenith Bank"));

        mockMvc.perform(get("/api/v1/work-queue")
                        .header("Authorization", "Bearer " + directorToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(4));

        // Director marks all read -> read for Director, unread count = 0 for Director, still unread for Examiner
        mockMvc.perform(post("/api/v1/notifications/read-all")
                        .header("Authorization", "Bearer " + directorToken))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/v1/notifications")
                        .header("Authorization", "Bearer " + directorToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].read").value(true));

        mockMvc.perform(get("/api/v1/dashboard/summary")
                        .header("Authorization", "Bearer " + directorToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.unreadNotifications").value(0));

        mockMvc.perform(get("/api/v1/notifications")
                        .header("Authorization", "Bearer " + examinerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].read").value(false));
    }

    @Test
    void notificationsAreScopedByAudienceAndInstitutionAndMarkReadChecksOwnership() throws Exception {
        String meridianPortalToken = loginPortal("MCB-001", "grace.mbeki@meridianbank.demo");
        String northstarPortalToken = loginPortal("NMB-002", "ibrahim.sani@northstarbank.demo");

        // Portal users must never see regulator broadcast rows (V5:42-45)
        mockMvc.perform(get("/api/v1/notifications")
                        .header("Authorization", "Bearer " + meridianPortalToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(0));

        // Portal user cannot mark a regulator notification as read (403)
        mockMvc.perform(post("/api/v1/notifications/00000011-0001-4001-a011-000000000001/read")
                        .header("Authorization", "Bearer " + meridianPortalToken))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("FORBIDDEN_ACTION"));

        // Seed an INSTITUTION notification for Meridian (MCB-001)
        NotificationEntity instNotif = new NotificationEntity();
        instNotif.setAudience(NotificationEntity.AUDIENCE_INSTITUTION);
        instNotif.setInstitutionId(UUID.fromString("00000001-0001-4001-a001-000000000001"));
        instNotif.setCategory("information-request");
        instNotif.setSeverity("info");
        instNotif.setTitle("Information Request Issued");
        instNotif.setBody("COR-2026-011 requires your response.");
        instNotif.setRecordRef("COR-2026-011");
        instNotif.setTargetRoute("/portal/requests");
        NotificationEntity saved = notificationRepository.save(instNotif);

        // Meridian sees it and can mark it read; Northstar cannot see it or mark it read
        mockMvc.perform(get("/api/v1/notifications")
                        .header("Authorization", "Bearer " + meridianPortalToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].read").value(false));

        mockMvc.perform(get("/api/v1/notifications")
                        .header("Authorization", "Bearer " + northstarPortalToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(0));

        mockMvc.perform(post("/api/v1/notifications/" + saved.getId() + "/read")
                        .header("Authorization", "Bearer " + northstarPortalToken))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("FORBIDDEN_ACTION"));

        mockMvc.perform(post("/api/v1/notifications/" + saved.getId() + "/read")
                        .header("Authorization", "Bearer " + meridianPortalToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.read").value(true));
    }
}
