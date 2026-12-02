package com.banking.backend.admin;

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
class AdminControllerTest {

    private static final String SEEDED_SYS_ADMIN_ID = "5a4b3c2d-1e0f-4a98-8776-6554433221a0";

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private AdminService adminService;

    private final ObjectMapper objectMapper = new ObjectMapper();

    private String login(String email, String password) throws Exception {
        MvcResult res = mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"" + email + "\",\"password\":\"" + password + "\",\"rememberDevice\":false}"))
                .andExpect(status().isOk())
                .andReturn();
        return objectMapper.readTree(res.getResponse().getContentAsString()).get("accessToken").asText();
    }

    private String login(String email) throws Exception {
        return login(email, "demo1234");
    }

    @Test
    void systemAdminCanProvisionUserAndViewAuditTrail() throws Exception {
        String token = login("samuel.tunde@meridia-central.gov");

        mockMvc.perform(post("/api/v1/admin/users")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"fullName":"Kemi Adewale","email":"kemi.adewale@meridia-central.gov","jobTitle":"Examiner","roleKey":"examiner"}
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.email").value("kemi.adewale@meridia-central.gov"))
                .andExpect(jsonPath("$.roleKey").value("examiner"));

        mockMvc.perform(get("/api/v1/admin/audit-trail")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items[0].action").value("USER_PROVISIONED"));
    }

    @Test
    void examinerIsForbiddenFromProvisioningUsers() throws Exception {
        String token = login("nkechi.balogun@meridia-central.gov");

        mockMvc.perform(post("/api/v1/admin/users")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"fullName":"Blocked User","email":"blocked@meridia-central.gov","jobTitle":"Examiner","roleKey":"examiner"}
                                """))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("FORBIDDEN_ACTION"));
    }

    @Test
    void directorCannotEscalateToSystemAdminOrDirectorOrModifyAdminUsers() throws Exception {
        String directorToken = login("amara.osei@meridia-central.gov");

        mockMvc.perform(post("/api/v1/admin/users")
                        .header("Authorization", "Bearer " + directorToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"fullName":"Escalated Admin","email":"escalated.admin@meridia-central.gov","jobTitle":"Admin","roleKey":"system-administrator"}
                                """))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("FORBIDDEN_ACTION"));

        mockMvc.perform(post("/api/v1/admin/users")
                        .header("Authorization", "Bearer " + directorToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"fullName":"Peer Director","email":"peer.director@meridia-central.gov","jobTitle":"Director","roleKey":"director-of-supervision"}
                                """))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("FORBIDDEN_ACTION"));

        mockMvc.perform(post("/api/v1/admin/users/" + SEEDED_SYS_ADMIN_ID + "/suspend")
                        .header("Authorization", "Bearer " + directorToken))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("FORBIDDEN_ACTION"));

        // Delegated non-admin provisioning remains permitted
        mockMvc.perform(post("/api/v1/admin/users")
                        .header("Authorization", "Bearer " + directorToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"fullName":"Delegated Examiner","email":"delegated.examiner@meridia-central.gov","jobTitle":"Examiner","roleKey":"examiner"}
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.roleKey").value("examiner"));
    }

    @Test
    void blocksSelfSuspensionAndSuspendingLastSystemAdministrator() throws Exception {
        String sysAdminToken = login("samuel.tunde@meridia-central.gov");

        // Self-suspension blocked (409)
        mockMvc.perform(post("/api/v1/admin/users/" + SEEDED_SYS_ADMIN_ID + "/suspend")
                        .header("Authorization", "Bearer " + sysAdminToken))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("CONFLICT"));

        // Create a second System Administrator, sign in as them, suspend the first, then verify last-admin guard
        MvcResult secondAdminRes = mockMvc.perform(post("/api/v1/admin/users")
                        .header("Authorization", "Bearer " + sysAdminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"fullName":"Adaeze Obi","email":"adaeze.obi@meridia-central.gov","jobTitle":"System Administrator","roleKey":"system-administrator","initialPassword":"TempAdminPass!2026"}
                                """))
                .andExpect(status().isCreated())
                .andReturn();
        String secondAdminId = objectMapper.readTree(secondAdminRes.getResponse().getContentAsString()).get("id").asText();

        // Now there are 2 active sysadmins, so Samuel can suspend Adaeze and reactivate her
        mockMvc.perform(post("/api/v1/admin/users/" + secondAdminId + "/suspend")
                        .header("Authorization", "Bearer " + sysAdminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.active").value(false));

        // With Adaeze suspended, Samuel is the sole active System Administrator:
        // even a non-self sysadmin principal cannot suspend the last active System Administrator
        var detachedAdminActor = new com.banking.backend.auth.AuthenticatedActor(
                java.util.UUID.fromString(secondAdminId),
                "Adaeze Obi",
                "adaeze.obi@meridia-central.gov",
                com.banking.backend.auth.RoleKey.SYSTEM_ADMINISTRATOR,
                null,
                null
        );
        org.assertj.core.api.Assertions.assertThatThrownBy(() ->
                        adminService.setUserActive(detachedAdminActor, java.util.UUID.fromString(SEEDED_SYS_ADMIN_ID), false))
                .isInstanceOf(com.banking.backend.common.exception.ConflictException.class)
                .hasMessageContaining("last active System Administrator");

        mockMvc.perform(post("/api/v1/admin/users/" + secondAdminId + "/reactivate")
                        .header("Authorization", "Bearer " + sysAdminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.active").value(true));
    }

    @Test
    void invalidRoleKeyReturnsBadRequestInsteadOfServerError() throws Exception {
        String sysAdminToken = login("samuel.tunde@meridia-central.gov");

        mockMvc.perform(post("/api/v1/admin/users")
                        .header("Authorization", "Bearer " + sysAdminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"fullName":"Invalid Role","email":"invalid.role@meridia-central.gov","jobTitle":"Analyst","roleKey":"not-a-real-role"}
                                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("BAD_REQUEST"));
    }

    @Test
    void shortInitialPasswordIsRejected() throws Exception {
        String sysAdminToken = login("samuel.tunde@meridia-central.gov");

        mockMvc.perform(post("/api/v1/admin/users")
                        .header("Authorization", "Bearer " + sysAdminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"fullName":"Weak Password","email":"weak.password@meridia-central.gov","jobTitle":"Analyst","roleKey":"examiner","initialPassword":"demo1234"}
                                """))
                .andExpect(status().isBadRequest());
    }

    @Test
    void userProvisionedWithoutPasswordCannotSignInWithFormerSharedDefault() throws Exception {
        String sysAdminToken = login("samuel.tunde@meridia-central.gov");

        mockMvc.perform(post("/api/v1/admin/users")
                        .header("Authorization", "Bearer " + sysAdminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"fullName":"No Default","email":"no.default@meridia-central.gov","jobTitle":"Analyst","roleKey":"examiner"}
                                """))
                .andExpect(status().isCreated());

        mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"email":"no.default@meridia-central.gov","password":"demo1234","rememberDevice":false}
                                """))
                .andExpect(status().is4xxClientError());
    }
}
