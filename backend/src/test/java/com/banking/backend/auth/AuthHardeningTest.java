package com.banking.backend.auth;

import com.banking.backend.admin.AuditEventRepository;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
class AuthHardeningTest {

    private static final String PASSWORD = "Correct-Horse-12";

    @Autowired private MockMvc mockMvc;
    @Autowired private AppUserRepository users;
    @Autowired private PasswordEncoder encoder;
    @Autowired private TotpService totp;
    @Autowired private AuthService authService;
    @Autowired private AuditEventRepository audit;

    private final ObjectMapper json = new ObjectMapper();

    private AppUserEntity newUser(String role, boolean mustChange) {
        AppUserEntity u = new AppUserEntity();
        String tag = UUID.randomUUID().toString().substring(0, 8);
        u.setId(UUID.randomUUID());
        u.setStaffId("TST-" + tag);
        u.setFullName("Test " + tag);
        u.setEmail("auth." + tag + "@meridia-central.gov");
        u.setInitials("TT");
        u.setJobTitle("Tester");
        u.setRoleKey(role);
        u.setPasswordHash(encoder.encode(PASSWORD));
        u.setActive(true);
        u.setMfaEnabled(false);
        u.setMfaVerified(false);
        u.setMustChangePassword(mustChange);
        return users.save(u);
    }

    private ResultActions login(String email, String password, String totpCode) throws Exception {
        String code = totpCode == null ? "" : ",\"totpCode\":\"" + totpCode + "\"";
        return mockMvc.perform(post("/api/v1/auth/login").contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"" + email + "\",\"password\":\"" + password + "\",\"rememberDevice\":false" + code + "}"));
    }

    private JsonNode body(ResultActions r) throws Exception {
        return json.readTree(r.andReturn().getResponse().getContentAsString());
    }

    private String bearer(JsonNode session) {
        return "Bearer " + session.get("accessToken").asText();
    }

    @Test
    void loginErrorsAreGenericAndRepeatedFailuresLockTheAccount() throws Exception {
        AppUserEntity u = newUser("examiner", false);
        String unknown = body(login("nobody." + UUID.randomUUID() + "@meridia-central.gov", PASSWORD, null)
                .andExpect(status().isBadRequest())).get("message").asText();
        String wrong = body(login(u.getEmail(), "Wrong-Password-1", null)
                .andExpect(status().isBadRequest())).get("message").asText();
        assertThat(unknown).isEqualTo(wrong).isEqualTo("Invalid credentials");

        for (int i = 0; i < 4; i++) {
            login(u.getEmail(), "Wrong-Password-1", null).andExpect(status().isBadRequest());
        }
        // Locked: even the right password is refused, with the same generic message.
        login(u.getEmail(), PASSWORD, null)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Invalid credentials"));
        assertThat(users.findById(u.getId()).orElseThrow().getLockedUntil()).isNotNull();
        assertThat(audit.findAll()).anyMatch(e -> "ACCOUNT_LOCKED".equals(e.getAction())
                && u.getId().toString().equals(e.getActorId()));
    }

    @Test
    void refreshTokensRotateAndReuseRevokesTheFamily() throws Exception {
        AppUserEntity u = newUser("examiner", false);
        JsonNode first = body(login(u.getEmail(), PASSWORD, null).andExpect(status().isOk()));
        String r1 = first.get("refreshToken").asText();
        assertThat(first.get("expiresIn").asLong()).isPositive();
        assertThat(r1).isNotBlank();

        JsonNode second = body(mockMvc.perform(post("/api/v1/auth/refresh").contentType(MediaType.APPLICATION_JSON)
                .content("{\"refreshToken\":\"" + r1 + "\"}")).andExpect(status().isOk()));
        String r2 = second.get("refreshToken").asText();
        assertThat(r2).isNotEqualTo(r1);

        mockMvc.perform(post("/api/v1/auth/refresh").contentType(MediaType.APPLICATION_JSON)
                .content("{\"refreshToken\":\"" + r1 + "\"}")).andExpect(status().isUnauthorized());
        // Reuse of r1 revoked the whole family, so r2 is dead too.
        mockMvc.perform(post("/api/v1/auth/refresh").contentType(MediaType.APPLICATION_JSON)
                .content("{\"refreshToken\":\"" + r2 + "\"}")).andExpect(status().isUnauthorized());
    }

    @Test
    void logoutAllSessionsInvalidatesOutstandingAccessTokens() throws Exception {
        AppUserEntity u = newUser("examiner", false);
        JsonNode s = body(login(u.getEmail(), PASSWORD, null).andExpect(status().isOk()));
        mockMvc.perform(get("/api/v1/auth/me").header("Authorization", bearer(s))).andExpect(status().isOk());
        mockMvc.perform(post("/api/v1/auth/logout").header("Authorization", bearer(s))
                        .contentType(MediaType.APPLICATION_JSON).content("{\"allSessions\":true}"))
                .andExpect(status().isNoContent());
        mockMvc.perform(get("/api/v1/auth/me").header("Authorization", bearer(s))).andExpect(status().isUnauthorized());
    }

    @Test
    void suspendedUsersTokenIsRejectedImmediately() throws Exception {
        AppUserEntity u = newUser("examiner", false);
        JsonNode s = body(login(u.getEmail(), PASSWORD, null).andExpect(status().isOk()));
        JsonNode admin = body(login("samuel.tunde@meridia-central.gov", "demo1234", null).andExpect(status().isOk()));
        mockMvc.perform(post("/api/v1/admin/users/" + u.getId() + "/suspend").header("Authorization", bearer(admin)))
                .andExpect(status().isOk());
        mockMvc.perform(get("/api/v1/examinations").header("Authorization", bearer(s))).andExpect(status().isUnauthorized());
        login(u.getEmail(), PASSWORD, null).andExpect(status().isBadRequest());
    }

    @Test
    void institutionUserCannotReachAdminEndpoints() throws Exception {
        JsonNode portal = body(mockMvc.perform(post("/api/v1/auth/portal-login").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"institutionCode\":\"MCB-001\",\"email\":\"grace.mbeki@meridianbank.demo\",\"password\":\"demo1234\"}"))
                .andExpect(status().isOk()));
        mockMvc.perform(get("/api/v1/admin/users").header("Authorization", bearer(portal))).andExpect(status().isForbidden());
        mockMvc.perform(get("/api/v1/admin/roles").header("Authorization", bearer(portal))).andExpect(status().isForbidden());
    }

    @Test
    void mfaCodesCannotBeReplayedAndReEnrolmentNeedsTheCurrentCode() throws Exception {
        AppUserEntity u = newUser("examiner", false);
        JsonNode s = body(login(u.getEmail(), PASSWORD, null).andExpect(status().isOk()));
        String secret = body(mockMvc.perform(post("/api/v1/auth/mfa/setup").header("Authorization", bearer(s)))
                .andExpect(status().isOk())).get("secret").asText();
        // A repeated setup call (page reload, double effect) returns the same unconfirmed key.
        assertThat(body(mockMvc.perform(post("/api/v1/auth/mfa/setup").header("Authorization", bearer(s)))
                .andExpect(status().isOk())).get("secret").asText()).isEqualTo(secret);
        long step = totp.currentStep();
        String enrolCode = totp.generateCode(secret, step);
        mockMvc.perform(post("/api/v1/auth/mfa/verify-setup").header("Authorization", bearer(s))
                        .contentType(MediaType.APPLICATION_JSON).content("{\"code\":\"" + enrolCode + "\"}"))
                .andExpect(status().isOk());

        // Same code again at login: replay, rejected.
        login(u.getEmail(), PASSWORD, enrolCode).andExpect(status().isBadRequest());
        JsonNode s2 = body(login(u.getEmail(), PASSWORD, totp.generateCode(secret, step + 1)).andExpect(status().isOk()));

        // Already verified: /mfa/setup without the current code is refused.
        mockMvc.perform(post("/api/v1/auth/mfa/setup").header("Authorization", bearer(s2)))
                .andExpect(status().isBadRequest());
        // Step+1 is spent too, and step-1 is older than the last accepted step.
        mockMvc.perform(post("/api/v1/auth/mfa/setup").header("Authorization", bearer(s2))
                        .contentType(MediaType.APPLICATION_JSON).content("{\"code\":\"" + totp.generateCode(secret, step - 1) + "\"}"))
                .andExpect(status().isBadRequest());
        assertThat(audit.findAll()).anyMatch(e -> "MFA_REPLAY_REJECTED".equals(e.getAction())
                && u.getId().toString().equals(e.getActorId()));
    }

    @Test
    void temporaryPasswordAccountsMustChangePasswordFirst() throws Exception {
        AppUserEntity u = newUser("examiner", true);
        JsonNode s = body(login(u.getEmail(), PASSWORD, null)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.passwordChangeRequired").value(true)));
        assertThat(s.get("refreshToken").isNull()).isTrue();
        mockMvc.perform(get("/api/v1/examinations").header("Authorization", bearer(s)))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("PASSWORD_CHANGE_REQUIRED"));
        mockMvc.perform(post("/api/v1/auth/change-password").header("Authorization", bearer(s))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"currentPassword\":\"" + PASSWORD + "\",\"newPassword\":\"short\"}"))
                .andExpect(status().isBadRequest());
        JsonNode changed = body(mockMvc.perform(post("/api/v1/auth/change-password").header("Authorization", bearer(s))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"currentPassword\":\"" + PASSWORD + "\",\"newPassword\":\"Brand-New-Pass-77\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.passwordChangeRequired").value(false)));
        mockMvc.perform(get("/api/v1/examinations").header("Authorization", bearer(changed))).andExpect(status().isOk());
        // The restricted token was issued before the change and is now stale.
        mockMvc.perform(get("/api/v1/auth/me").header("Authorization", bearer(s))).andExpect(status().isUnauthorized());
    }

    @Test
    void passwordResetTokensAreSingleUse() throws Exception {
        mockMvc.perform(post("/api/v1/auth/password-reset/request").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"nobody@meridia-central.gov\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.accepted").value(true));

        AppUserEntity u = newUser("examiner", false);
        String token = authService.issueResetToken(u);
        String confirm = "{\"token\":\"" + token + "\",\"newPassword\":\"Reset-Pass-2026!\"}";
        mockMvc.perform(post("/api/v1/auth/password-reset/confirm").contentType(MediaType.APPLICATION_JSON).content(confirm))
                .andExpect(status().isOk());
        login(u.getEmail(), "Reset-Pass-2026!", null).andExpect(status().isOk());
        login(u.getEmail(), PASSWORD, null).andExpect(status().isBadRequest());
        mockMvc.perform(post("/api/v1/auth/password-reset/confirm").contentType(MediaType.APPLICATION_JSON).content(confirm))
                .andExpect(status().isBadRequest());
    }
}
