package com.banking.backend.examination;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.time.LocalDate;
import java.util.UUID;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * M1 five-case matrix for the examination journey and portal-reachable endpoints:
 * allowed role succeeds, disallowed role 403, other institution 403, invalid transition 409,
 * invalid payload 400.
 */
@SpringBootTest
@AutoConfigureMockMvc
@TestPropertySource(properties = {
        "app.mail.enabled=false",
        "app.storage.dir=${java.io.tmpdir}/atheris-reg-test-uploads"
})
class SupervisoryAccessMatrixTest {

    private static final String PASSWORD = "demo1234"; // dev-seed only (db/seed-dev)
    private static final String MERIDIAN = "00000001-0001-4001-a001-000000000001";
    private static final String MERIDIAN_EXAM = "00000030-0001-4001-a030-000000000001";
    private static final String NORTHSTAR_EXAM = "00000030-0003-4003-a030-000000000003";
    private static final String MERIDIAN_RETURN_SUBMITTED = "00000040-0004-4004-a040-000000000004";
    private static final String MERIDIAN_DIRECTIVE = "00000051-0001-4001-a051-000000000001";

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private CorrectiveActionRepository capRepository;

    private final ObjectMapper objectMapper = new ObjectMapper();

    private String regulator(String user) throws Exception {
        MvcResult res = mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"" + user + "@meridia-central.gov\",\"password\":\"" + PASSWORD + "\",\"rememberDevice\":false}"))
                .andExpect(status().isOk())
                .andReturn();
        return "Bearer " + objectMapper.readTree(res.getResponse().getContentAsString()).get("accessToken").asText();
    }

    private String portal(String code, String email) throws Exception {
        MvcResult res = mockMvc.perform(post("/api/v1/auth/portal-login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"institutionCode\":\"" + code + "\",\"email\":\"" + email + "\",\"password\":\"" + PASSWORD + "\"}"))
                .andExpect(status().isOk())
                .andReturn();
        return "Bearer " + objectMapper.readTree(res.getResponse().getContentAsString()).get("accessToken").asText();
    }

    private String examJson(String title) {
        return "{\"title\":\"" + title + "\",\"institutionId\":\"" + MERIDIAN + "\",\"examType\":\"Targeted\","
                + "\"plannedStart\":\"2027-01-10\",\"plannedEnd\":\"2027-01-24\",\"scopeSummary\":\"Matrix test\"}";
    }

    private String findingJson(String examId) {
        return "{\"examinationId\":\"" + examId + "\",\"institutionId\":\"" + MERIDIAN + "\",\"title\":\"Matrix finding\","
                + "\"institutionFacingSummary\":\"Summary\",\"severity\":\"Medium\",\"domain\":\"Credit\",\"dueDate\":\"2027-02-01\"}";
    }

    private String id(MvcResult res) throws Exception {
        return objectMapper.readTree(res.getResponse().getContentAsString()).get("id").asText();
    }

    @Test
    void rolesWithoutSupervisoryWritesAreRefused() throws Exception {
        for (String user : new String[]{"femi.olatunji", "samuel.tunde", "bimpe.adeola"}) {
            String token = regulator(user);
            mockMvc.perform(post("/api/v1/examinations").header("Authorization", token)
                            .contentType(MediaType.APPLICATION_JSON).content(examJson("Refused")))
                    .andExpect(status().isForbidden());
            mockMvc.perform(post("/api/v1/findings").header("Authorization", token)
                            .contentType(MediaType.APPLICATION_JSON).content(findingJson(MERIDIAN_EXAM)))
                    .andExpect(status().isForbidden());
        }
    }

    @Test
    void examinationCreateAndStageFollowTheMatrix() throws Exception {
        String principal = regulator("fatima.bello");

        // Invalid payloads -> 400
        mockMvc.perform(post("/api/v1/examinations").header("Authorization", principal)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"institutionId\":\"" + MERIDIAN + "\",\"examType\":\"Targeted\"}"))
                .andExpect(status().isBadRequest());
        mockMvc.perform(post("/api/v1/examinations").header("Authorization", principal)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(examJson("Bad date").replace("2027-01-10", "2027-13-45")))
                .andExpect(status().isBadRequest());

        String examId = id(mockMvc.perform(post("/api/v1/examinations").header("Authorization", principal)
                        .contentType(MediaType.APPLICATION_JSON).content(examJson("Matrix exam")))
                .andExpect(status().isCreated()).andReturn());

        mockMvc.perform(post("/api/v1/examinations/" + examId + "/stage").header("Authorization", principal)
                        .contentType(MediaType.APPLICATION_JSON).content("{\"stage\":\"Banana\",\"status\":\"In Progress\"}"))
                .andExpect(status().isBadRequest());
        mockMvc.perform(post("/api/v1/examinations/" + examId + "/stage").header("Authorization", regulator("nkechi.balogun"))
                        .contentType(MediaType.APPLICATION_JSON).content("{\"stage\":\"Fieldwork\",\"status\":\"In Progress\"}"))
                .andExpect(status().isForbidden());
        mockMvc.perform(post("/api/v1/examinations/" + examId + "/stage").header("Authorization", principal)
                        .contentType(MediaType.APPLICATION_JSON).content("{\"stage\":\"Closed\",\"status\":\"Completed\"}"))
                .andExpect(status().isOk());
        mockMvc.perform(post("/api/v1/examinations/" + examId + "/stage").header("Authorization", principal)
                        .contentType(MediaType.APPLICATION_JSON).content("{\"stage\":\"Fieldwork\",\"status\":\"In Progress\"}"))
                .andExpect(status().isConflict());
    }

    @Test
    void findingApprovalEnforcesTierStatusAndMakerChecker() throws Exception {
        String examiner = regulator("nkechi.balogun");
        String director = regulator("amara.osei");

        String fndId = id(mockMvc.perform(post("/api/v1/findings").header("Authorization", examiner)
                        .contentType(MediaType.APPLICATION_JSON).content(findingJson(MERIDIAN_EXAM)))
                .andExpect(status().isCreated()).andReturn());

        // Finding linked to another institution's examination -> 400
        mockMvc.perform(post("/api/v1/findings").header("Authorization", examiner)
                        .contentType(MediaType.APPLICATION_JSON).content(findingJson(NORTHSTAR_EXAM)))
                .andExpect(status().isBadRequest());

        mockMvc.perform(post("/api/v1/findings/" + fndId + "/approve").header("Authorization", examiner))
                .andExpect(status().isForbidden());
        mockMvc.perform(post("/api/v1/findings/" + fndId + "/approve").header("Authorization", director))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("Confirmed"));
        mockMvc.perform(post("/api/v1/findings/" + fndId + "/approve").header("Authorization", director))
                .andExpect(status().isConflict());

        // Maker-checker: the director cannot approve a finding they raised
        String ownId = id(mockMvc.perform(post("/api/v1/findings").header("Authorization", director)
                        .contentType(MediaType.APPLICATION_JSON).content(findingJson(MERIDIAN_EXAM)))
                .andExpect(status().isCreated()).andReturn());
        mockMvc.perform(post("/api/v1/findings/" + ownId + "/approve").header("Authorization", director))
                .andExpect(status().isForbidden());
    }

    @Test
    void capClosureRequiresEvidenceTierAndOwnership() throws Exception {
        CorrectiveActionEntity cap = new CorrectiveActionEntity();
        cap.setReference("CAP-MATRIX-" + UUID.randomUUID().toString().substring(0, 6));
        cap.setFindingId(UUID.fromString("00000031-0001-4001-a031-000000000001"));
        cap.setFindingRef("FND-2026-101");
        cap.setInstitutionId(UUID.fromString(MERIDIAN));
        cap.setInstitutionName("Meridian Commercial Bank");
        cap.setTitle("Matrix CAP");
        cap.setStatus("Open");
        cap.setProgressPct(0);
        cap.setDueDate(LocalDate.now().plusDays(30));
        cap.setOwnerName("Grace Mbeki");
        String capId = capRepository.save(cap).getId().toString();

        String teamLead = regulator("chuka.eze");
        String evidence = "{\"note\":\"Rules re-tuned\",\"progressPct\":100}";

        // No evidence yet -> 409
        mockMvc.perform(post("/api/v1/remediation/" + capId + "/close").header("Authorization", teamLead))
                .andExpect(status().isConflict());
        // Other institution and viewer -> 403
        mockMvc.perform(post("/api/v1/remediation/" + capId + "/evidence")
                        .header("Authorization", portal("NMB-002", "ibrahim.sani@northstarbank.demo"))
                        .contentType(MediaType.APPLICATION_JSON).content(evidence))
                .andExpect(status().isForbidden());
        // Bad payload -> 400
        String meridianAdmin = portal("MCB-001", "grace.mbeki@meridianbank.demo");
        mockMvc.perform(post("/api/v1/remediation/" + capId + "/evidence").header("Authorization", meridianAdmin)
                        .contentType(MediaType.APPLICATION_JSON).content("{\"progressPct\":50}"))
                .andExpect(status().isBadRequest());
        mockMvc.perform(post("/api/v1/remediation/" + capId + "/evidence").header("Authorization", meridianAdmin)
                        .contentType(MediaType.APPLICATION_JSON).content(evidence))
                .andExpect(status().isOk());
        // Institutions and examiners can never close
        mockMvc.perform(post("/api/v1/remediation/" + capId + "/close").header("Authorization", meridianAdmin))
                .andExpect(status().isForbidden());
        mockMvc.perform(post("/api/v1/remediation/" + capId + "/close").header("Authorization", regulator("nkechi.balogun")))
                .andExpect(status().isForbidden());
        mockMvc.perform(post("/api/v1/remediation/" + capId + "/close").header("Authorization", teamLead))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("Closed"));
        // Closed -> no more evidence, no re-close
        mockMvc.perform(post("/api/v1/remediation/" + capId + "/evidence").header("Authorization", meridianAdmin)
                        .contentType(MediaType.APPLICATION_JSON).content(evidence))
                .andExpect(status().isConflict());
        mockMvc.perform(post("/api/v1/remediation/" + capId + "/close").header("Authorization", teamLead))
                .andExpect(status().isConflict());
    }

    @Test
    void portalEvidenceIsScopedToOwnInstitution() throws Exception {
        String northstar = portal("NMB-002", "ibrahim.sani@northstarbank.demo");
        String meridianAdmin = portal("MCB-001", "grace.mbeki@meridianbank.demo");
        String body = "{\"examinationId\":\"%s\",\"title\":\"Board minutes\",\"category\":\"Governance\",\"confidentiality\":\"Restricted\"}";

        mockMvc.perform(post("/api/v1/evidence").header("Authorization", northstar)
                        .contentType(MediaType.APPLICATION_JSON).content(body.formatted(MERIDIAN_EXAM)))
                .andExpect(status().isForbidden());
        mockMvc.perform(post("/api/v1/evidence").header("Authorization", portal("CPB-004", "zara.nwosu@crestlinepay.demo"))
                        .contentType(MediaType.APPLICATION_JSON).content(body.formatted(MERIDIAN_EXAM)))
                .andExpect(status().isForbidden());
        // Own institution succeeds; confidentiality is set by the server, not the uploader
        mockMvc.perform(post("/api/v1/evidence").header("Authorization", meridianAdmin)
                        .contentType(MediaType.APPLICATION_JSON).content(body.formatted(MERIDIAN_EXAM)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.institutionId").value(MERIDIAN))
                .andExpect(jsonPath("$.confidentiality").value("Confidential"));
        // Unknown examination -> 404
        mockMvc.perform(post("/api/v1/evidence").header("Authorization", meridianAdmin)
                        .contentType(MediaType.APPLICATION_JSON).content(body.formatted(UUID.randomUUID())))
                .andExpect(status().isNotFound());
        // Read-only supervisor cannot upload
        mockMvc.perform(post("/api/v1/evidence").header("Authorization", regulator("femi.olatunji"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"institutionId\":\"" + MERIDIAN + "\",\"title\":\"x\",\"category\":\"Other\",\"confidentiality\":\"Internal\"}"))
                .andExpect(status().isForbidden());
    }

    @Test
    void portalReturnsAndDirectivesAreScopedAndGuarded() throws Exception {
        String northstar = portal("NMB-002", "ibrahim.sani@northstarbank.demo");
        String director = regulator("amara.osei");

        // Another institution's return -> 403; regulators cannot file returns -> 403
        mockMvc.perform(post("/api/v1/returns/" + MERIDIAN_RETURN_SUBMITTED + "/submit").header("Authorization", northstar)
                        .contentType(MediaType.APPLICATION_JSON).content("{\"fileName\":\"x.xlsx\"}"))
                .andExpect(status().isForbidden());
        mockMvc.perform(post("/api/v1/returns/" + MERIDIAN_RETURN_SUBMITTED + "/submit").header("Authorization", director)
                        .contentType(MediaType.APPLICATION_JSON).content("{\"fileName\":\"x.xlsx\"}"))
                .andExpect(status().isForbidden());
        // Analysts may not accept/reject -> 403; unknown decision -> 400; once accepted it cannot be
        // reviewed again or resubmitted -> 409
        mockMvc.perform(post("/api/v1/returns/" + MERIDIAN_RETURN_SUBMITTED + "/review").header("Authorization", regulator("peter.okonjo"))
                        .contentType(MediaType.APPLICATION_JSON).content("{\"decision\":\"Accepted\"}"))
                .andExpect(status().isForbidden());
        mockMvc.perform(post("/api/v1/returns/" + MERIDIAN_RETURN_SUBMITTED + "/review").header("Authorization", director)
                        .contentType(MediaType.APPLICATION_JSON).content("{\"decision\":\"Maybe\"}"))
                .andExpect(status().isBadRequest());
        mockMvc.perform(post("/api/v1/returns/" + MERIDIAN_RETURN_SUBMITTED + "/review").header("Authorization", director)
                        .contentType(MediaType.APPLICATION_JSON).content("{\"decision\":\"Accepted\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("Accepted"));
        mockMvc.perform(post("/api/v1/returns/" + MERIDIAN_RETURN_SUBMITTED + "/review").header("Authorization", director)
                        .contentType(MediaType.APPLICATION_JSON).content("{\"decision\":\"Rejected\"}"))
                .andExpect(status().isConflict());
        mockMvc.perform(post("/api/v1/returns/" + MERIDIAN_RETURN_SUBMITTED + "/submit")
                        .header("Authorization", portal("MCB-001", "grace.mbeki@meridianbank.demo"))
                        .contentType(MediaType.APPLICATION_JSON).content("{\"fileName\":\"x.xlsx\"}"))
                .andExpect(status().isConflict());

        // Directive acknowledgement belongs to the addressed institution only
        mockMvc.perform(post("/api/v1/enforcement/directives/" + MERIDIAN_DIRECTIVE + "/acknowledge").header("Authorization", director))
                .andExpect(status().isForbidden());
        mockMvc.perform(post("/api/v1/enforcement/directives/" + MERIDIAN_DIRECTIVE + "/acknowledge").header("Authorization", northstar))
                .andExpect(status().isForbidden());
    }
}
