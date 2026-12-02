package com.banking.backend.admin;

import com.banking.backend.auth.AppUserRepository;
import com.banking.backend.auth.RoleKey;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("prod")
@TestPropertySource(properties = {
        "spring.datasource.url=jdbc:h2:mem:atheris_reg_prod_boot;MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1",
        "spring.flyway.locations=classpath:db/migration",
        "app.mail.enabled=false",
        "app.jwt.secret=prod-test-jwt-secret-key-at-least-32-bytes-long!!",
        "app.bootstrap.admin-email=bootstrap.admin@regulator.gov.test",
        "app.bootstrap.admin-password=BootstrapStrong!2026",
        "app.bootstrap.admin-name=Bootstrap Admin"
})
class ProdSeedAndBootstrapTest {

    @Autowired
    private AppUserRepository userRepository;

    @Autowired
    private AdminBootstrapInitializer bootstrapInitializer;

    @Autowired
    private MockMvc mockMvc;

    @Test
    void prodProfileExcludesDemoUsersAndBootstrapsSingleInitialSystemAdmin() throws Exception {
        assertThat(userRepository.findByEmailIgnoreCase("samuel.tunde@meridia-central.gov")).isEmpty();
        assertThat(userRepository.findByEmailIgnoreCase("amara.osei@meridia-central.gov")).isEmpty();
        assertThat(userRepository.findByEmailIgnoreCase("grace.mbeki@meridianbank.demo")).isEmpty();

        assertThat(userRepository.count()).isEqualTo(1L);
        assertThat(userRepository.countByRoleKeyAndActiveTrue(RoleKey.SYSTEM_ADMINISTRATOR.getKey())).isEqualTo(1L);

        // Idempotent when invoked again
        assertThat(bootstrapInitializer.bootstrapIfNeeded()).isFalse();
        assertThat(userRepository.count()).isEqualTo(1L);

        mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"email":"bootstrap.admin@regulator.gov.test","password":"BootstrapStrong!2026","rememberDevice":false}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.user.role").value("system-administrator"))
                .andExpect(jsonPath("$.jurisdictions.length()").value(3));
    }
}
