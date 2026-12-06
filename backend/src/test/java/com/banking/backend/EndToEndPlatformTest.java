package com.banking.backend;

import com.banking.backend.auth.AppUserEntity;
import com.banking.backend.auth.TotpService;
import com.banking.backend.common.mail.EmailNotificationService;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;
import org.mockito.ArgumentCaptor;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.nio.charset.StandardCharsets;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.argThat;
import static org.mockito.Mockito.verify;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@TestPropertySource(properties = {
        "app.mail.enabled=false",
        "app.storage.dir=${java.io.tmpdir}/atheris-reg-test-uploads"
})
class EndToEndPlatformTest {

    @Autowired
    private MockMvc mockMvc;

    @MockitoSpyBean
    private EmailNotificationService emailNotificationService;

    @Autowired
    private TotpService totpService;

    private final ObjectMapper objectMapper = new ObjectMapper();

    private String loginRegulator(String email, String password) throws Exception {
        MvcResult res = mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"" + email + "\",\"password\":\"" + password + "\",\"rememberDevice\":false}"))
                .andExpect(status().isOk())
                .andReturn();
        return objectMapper.readTree(res.getResponse().getContentAsString()).get("accessToken").asText();
    }

    private String loginPortal(String code, String email, String password) throws Exception {
        MvcResult res = mockMvc.perform(post("/api/v1/auth/portal-login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"institutionCode\":\"" + code + "\",\"email\":\"" + email + "\",\"password\":\"" + password + "\"}"))
                .andExpect(status().isOk())
                .andReturn();
        return objectMapper.readTree(res.getResponse().getContentAsString()).get("accessToken").asText();
    }

    @Test
    void welcomeEmailBodyContainsRequiredAccountDetails() {
        AppUserEntity regUser = new AppUserEntity();
        regUser.setStaffId("REG-999");
        regUser.setFullName("Amina Yusuf");
        regUser.setEmail("amina.yusuf@meridia-central.gov");
        regUser.setRoleKey("examiner");
        regUser.setJobTitle("Bank Examiner");

        String text = emailNotificationService.buildWelcomeEmailText(regUser, "TempPass!23");
        String html = emailNotificationService.buildWelcomeEmailHtml(regUser, "TempPass!23");

        assertThat(text).contains("Amina Yusuf", "REG-999", "Examiner", "TempPass!23", "/login");
        assertThat(html).contains("Amina Yusuf", "REG-999", "Examiner", "TempPass!23", "/login");

        AppUserEntity portalUser = new AppUserEntity();
        portalUser.setFullName("Chidi Okafor");
        portalUser.setEmail("chidi.okafor@meridianbank.demo");
        portalUser.setRoleKey("institution-submitter");
        portalUser.setJobTitle("Regulatory Reporting Lead");
        portalUser.setPortalInstitutionId(UUID.fromString("00000001-0001-4001-a001-000000000001"));
        portalUser.setPortalInstitutionCode("MCB-001");
        portalUser.setPortalInstitutionName("Meridian Commercial Bank");

        String portalHtml = emailNotificationService.buildWelcomeEmailHtml(portalUser, "demo1234");
        assertThat(portalHtml).contains("Chidi Okafor", "MCB-001", "Meridian Commercial Bank", "Institution Submitter", "/portal/login");
    }

    @Test
    void endToEndUploadDownloadAndAllModulesSmoke() throws Exception {
        String sysAdminToken = loginRegulator("samuel.tunde@meridia-central.gov", "demo1234");
        String directorToken = loginRegulator("amara.osei@meridia-central.gov", "demo1234");
        String portalToken = loginPortal("MCB-001", "grace.mbeki@meridianbank.demo", "demo1234");

        // 1. Provision new regulator user with generated password & verify immediate login + Authenticator App MFA setup
        String generatedPass = "E2ePass!" + UUID.randomUUID();
        mockMvc.perform(post("/api/v1/admin/users")
                        .header("Authorization", "Bearer " + sysAdminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"fullName\":\"E2E Examiner\",\"email\":\"e2e.examiner@meridia-central.gov\",\"roleKey\":\"examiner\",\"jobTitle\":\"Examiner\",\"initialPassword\":\"" + generatedPass + "\"}"))
                .andExpect(status().isCreated());
        String newUserToken = loginRegulator("e2e.examiner@meridia-central.gov", generatedPass);

        // Setup & verify Authenticator App MFA (TOTP)
        MvcResult mfaSetup = mockMvc.perform(post("/api/v1/auth/mfa/setup")
                        .header("Authorization", "Bearer " + newUserToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.secret").isNotEmpty())
                .andExpect(jsonPath("$.otpauthUri").value(org.hamcrest.Matchers.startsWith("otpauth://totp/")))
                .andReturn();
        String secret = objectMapper.readTree(mfaSetup.getResponse().getContentAsString()).get("secret").asText();
        String validTotp = totpService.generateCurrentCode(secret);

        mockMvc.perform(post("/api/v1/auth/mfa/verify-setup")
                        .header("Authorization", "Bearer " + newUserToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"code\":\"" + validTotp + "\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.mfaVerified").value(true));

        // Subsequent login without TOTP code is rejected; login with valid TOTP code succeeds.
        // The enrolment code's time step is now spent (replay protection), so sign in with the next step's code
        // (still inside the +/-1 step skew window).
        String nextTotp = totpService.generateCode(secret, totpService.currentStep() + 1);
        mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"e2e.examiner@meridia-central.gov\",\"password\":\"" + generatedPass + "\",\"rememberDevice\":false}"))
                .andExpect(status().isBadRequest());

        mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"e2e.examiner@meridia-central.gov\",\"password\":\"" + generatedPass + "\",\"rememberDevice\":false,\"totpCode\":\"" + nextTotp + "\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.user.mfaVerified").value(true));

        // 2. Provision new portal user & verify immediate portal login
        mockMvc.perform(post("/api/v1/portal/users")
                        .header("Authorization", "Bearer " + portalToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"fullName\":\"E2E Submitter\",\"email\":\"e2e.submitter@meridianbank.demo\",\"roleKey\":\"institution-submitter\",\"jobTitle\":\"Reporting Officer\"}"))
                .andExpect(status().isCreated());
        ArgumentCaptor<String> issuedPassword = ArgumentCaptor.forClass(String.class);
        verify(emailNotificationService).sendWelcomeEmail(
                argThat(u -> "e2e.submitter@meridianbank.demo".equals(u.getEmail())), issuedPassword.capture());
        assertThat(issuedPassword.getValue()).isNotEqualTo("demo1234").hasSize(16);
        mockMvc.perform(post("/api/v1/auth/portal-login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"institutionCode\":\"MCB-001\",\"email\":\"e2e.submitter@meridianbank.demo\",\"password\":\"demo1234\"}"))
                .andExpect(status().is4xxClientError());
        loginPortal("MCB-001", "e2e.submitter@meridianbank.demo", issuedPassword.getValue());

        // 3. Evidence multipart upload & download + Restricted gating
        byte[] evidenceBytes = "AML transaction monitoring sample export v1".getBytes(StandardCharsets.UTF_8);
        MockMultipartFile evidenceFile = new MockMultipartFile("file", "aml-sample.txt", "text/plain", evidenceBytes);

        MvcResult evUpload = mockMvc.perform(multipart("/api/v1/evidence/upload")
                        .file(evidenceFile)
                        .param("institutionId", "00000001-0001-4001-a001-000000000001")
                        .param("title", "E2E AML Evidence")
                        .param("category", "AML/CFT")
                        .param("confidentiality", "Confidential")
                        .header("Authorization", "Bearer " + directorToken))
                .andExpect(status().isCreated())
                // storagePath is server-internal and no longer exposed (M1 DTOs); persistence is proven by the download below
                .andExpect(jsonPath("$.reference").isNotEmpty())
                .andExpect(jsonPath("$.storagePath").doesNotExist())
                .andReturn();

        String evidenceId = objectMapper.readTree(evUpload.getResponse().getContentAsString()).get("id").asText();
        MvcResult evDownload = mockMvc.perform(get("/api/v1/evidence/" + evidenceId + "/download")
                        .header("Authorization", "Bearer " + directorToken))
                .andExpect(status().isOk())
                .andExpect(header().string(HttpHeaders.CONTENT_DISPOSITION, org.hamcrest.Matchers.containsString("attachment;")))
                .andReturn();
        assertThat(evDownload.getResponse().getContentAsByteArray()).isEqualTo(evidenceBytes);

        // Restricted evidence upload -> portal cannot download
        MockMultipartFile restrictedFile = new MockMultipartFile("file", "internal-memo.txt", "text/plain", "regulator only".getBytes(StandardCharsets.UTF_8));
        MvcResult restrictedRes = mockMvc.perform(multipart("/api/v1/evidence/upload")
                        .file(restrictedFile)
                        .param("institutionId", "00000001-0001-4001-a001-000000000001")
                        .param("title", "Internal Risk Memo")
                        .param("category", "Supervisory")
                        .param("confidentiality", "Restricted")
                        .header("Authorization", "Bearer " + directorToken))
                .andExpect(status().isCreated())
                .andReturn();
        String restrictedId = objectMapper.readTree(restrictedRes.getResponse().getContentAsString()).get("id").asText();
        mockMvc.perform(get("/api/v1/evidence/" + restrictedId + "/download")
                        .header("Authorization", "Bearer " + portalToken))
                .andExpect(status().isForbidden());

        // 4. Portal document multipart upload & download + Restricted doc blocked
        byte[] portalDocBytes = "Board AML Policy Signed PDF Payload".getBytes(StandardCharsets.UTF_8);
        MockMultipartFile portalFile = new MockMultipartFile("file", "board-aml-policy.pdf", "application/pdf", portalDocBytes);
        MvcResult docUpload = mockMvc.perform(multipart("/api/v1/portal/documents/upload")
                        .file(portalFile)
                        .param("title", "Signed Board AML Policy")
                        .param("category", "Governance")
                        .header("Authorization", "Bearer " + portalToken))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.fileName").value("board-aml-policy.pdf"))
                .andReturn();

        String docId = objectMapper.readTree(docUpload.getResponse().getContentAsString()).get("id").asText();
        MvcResult docDownload = mockMvc.perform(get("/api/v1/portal/documents/" + docId + "/download")
                        .header("Authorization", "Bearer " + portalToken))
                .andExpect(status().isOk())
                .andExpect(header().string(HttpHeaders.CONTENT_DISPOSITION, org.hamcrest.Matchers.startsWith("attachment; filename=\"board-aml-policy.pdf\"")))
                .andReturn();
        assertThat(docDownload.getResponse().getContentAsByteArray()).isEqualTo(portalDocBytes);

        mockMvc.perform(get("/api/v1/portal/documents/00000080-0003-4003-a080-000000000003/download")
                        .header("Authorization", "Bearer " + portalToken))
                .andExpect(status().isForbidden());

        // 5. Regulatory Return multipart upload -> download -> regulator review
        byte[] returnBytes = "MCB,AML-01,Oct2026,STR_COUNT=14".getBytes(StandardCharsets.UTF_8);
        MockMultipartFile returnFile = new MockMultipartFile("file", "MCB-AML01-Oct26.csv", "text/csv", returnBytes);
        mockMvc.perform(multipart("/api/v1/returns/00000040-0001-4001-a040-000000000001/upload")
                        .file(returnFile)
                        .header("Authorization", "Bearer " + portalToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("Submitted"))
                .andExpect(jsonPath("$.fileName").value("MCB-AML01-Oct26.csv"));

        MvcResult retDownload = mockMvc.perform(get("/api/v1/returns/00000040-0001-4001-a040-000000000001/download")
                        .header("Authorization", "Bearer " + directorToken))
                .andExpect(status().isOk())
                .andExpect(header().string(HttpHeaders.CONTENT_DISPOSITION, org.hamcrest.Matchers.startsWith("attachment; filename=\"MCB-AML01-Oct26.csv\"")))
                .andReturn();
        assertThat(retDownload.getResponse().getContentAsByteArray()).isEqualTo(returnBytes);

        mockMvc.perform(post("/api/v1/returns/00000040-0001-4001-a040-000000000001/review")
                        .header("Authorization", "Bearer " + directorToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"decision\":\"Accepted\",\"notes\":\"Verified E2E.\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.reviewStatus").value("Accepted"));

        // 6. All remaining module endpoints smoke check
        mockMvc.perform(get("/api/v1/health")).andExpect(status().isOk());
        mockMvc.perform(get("/api/v1/auth/me").header("Authorization", "Bearer " + directorToken)).andExpect(status().isOk());
        mockMvc.perform(get("/api/v1/dashboard/summary").header("Authorization", "Bearer " + directorToken)).andExpect(status().isOk());
        mockMvc.perform(get("/api/v1/search?q=Meridian").header("Authorization", "Bearer " + directorToken)).andExpect(status().isOk());
        mockMvc.perform(get("/api/v1/work-queue").header("Authorization", "Bearer " + directorToken)).andExpect(status().isOk());
        mockMvc.perform(get("/api/v1/notifications").header("Authorization", "Bearer " + directorToken)).andExpect(status().isOk());
        mockMvc.perform(get("/api/v1/institutions").header("Authorization", "Bearer " + directorToken)).andExpect(status().isOk());
        mockMvc.perform(get("/api/v1/risk-assessments").header("Authorization", "Bearer " + directorToken)).andExpect(status().isOk());
        mockMvc.perform(get("/api/v1/supervisory-plans").header("Authorization", "Bearer " + directorToken)).andExpect(status().isOk());
        mockMvc.perform(get("/api/v1/examinations").header("Authorization", "Bearer " + directorToken)).andExpect(status().isOk());
        mockMvc.perform(get("/api/v1/findings").header("Authorization", "Bearer " + directorToken)).andExpect(status().isOk());
        mockMvc.perform(get("/api/v1/remediation").header("Authorization", "Bearer " + directorToken)).andExpect(status().isOk());
        mockMvc.perform(get("/api/v1/early-warnings").header("Authorization", "Bearer " + directorToken)).andExpect(status().isOk());
        mockMvc.perform(get("/api/v1/prudential/indicators").header("Authorization", "Bearer " + directorToken)).andExpect(status().isOk());
        mockMvc.perform(get("/api/v1/prudential/stress-tests").header("Authorization", "Bearer " + directorToken)).andExpect(status().isOk());
        mockMvc.perform(get("/api/v1/enforcement/cases").header("Authorization", "Bearer " + directorToken)).andExpect(status().isOk());
        mockMvc.perform(get("/api/v1/enforcement/directives").header("Authorization", "Bearer " + directorToken)).andExpect(status().isOk());
        mockMvc.perform(get("/api/v1/enforcement/sanctions").header("Authorization", "Bearer " + directorToken)).andExpect(status().isOk());
        mockMvc.perform(get("/api/v1/enforcement/watchlist").header("Authorization", "Bearer " + directorToken)).andExpect(status().isOk());
        mockMvc.perform(get("/api/v1/regulatory/frameworks").header("Authorization", "Bearer " + directorToken)).andExpect(status().isOk());
        mockMvc.perform(get("/api/v1/regulatory/obligations").header("Authorization", "Bearer " + directorToken)).andExpect(status().isOk());
        mockMvc.perform(get("/api/v1/regulatory/correspondence").header("Authorization", "Bearer " + directorToken)).andExpect(status().isOk());
        mockMvc.perform(get("/api/v1/specialist/assessments").header("Authorization", "Bearer " + directorToken)).andExpect(status().isOk());
        mockMvc.perform(get("/api/v1/intelligence/programmes").header("Authorization", "Bearer " + directorToken)).andExpect(status().isOk());
        mockMvc.perform(get("/api/v1/intelligence/peer-benchmarking").header("Authorization", "Bearer " + directorToken)).andExpect(status().isOk());
        mockMvc.perform(get("/api/v1/intelligence/systemic-risk").header("Authorization", "Bearer " + directorToken)).andExpect(status().isOk());
        mockMvc.perform(get("/api/v1/intelligence/reports").header("Authorization", "Bearer " + directorToken)).andExpect(status().isOk());
        mockMvc.perform(get("/api/v1/portal/dashboard").header("Authorization", "Bearer " + portalToken)).andExpect(status().isOk());
        mockMvc.perform(get("/api/v1/portal/messages").header("Authorization", "Bearer " + portalToken)).andExpect(status().isOk());
        mockMvc.perform(get("/api/v1/portal/profile").header("Authorization", "Bearer " + portalToken)).andExpect(status().isOk());
    }
}
