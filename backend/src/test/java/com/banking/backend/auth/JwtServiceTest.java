package com.banking.backend.auth;

import org.junit.jupiter.api.Test;
import org.springframework.mock.env.MockEnvironment;

import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class JwtServiceTest {

    @Test
    void failsOutsideDevProfileWhenSecretMissing() {
        MockEnvironment prodEnv = new MockEnvironment();
        prodEnv.setActiveProfiles("prod");

        assertThatThrownBy(() -> new JwtService("", 86_400_000L, prodEnv))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("must be configured outside the 'dev' profile");
    }

    @Test
    void failsOutsideDevProfileWhenSecretShorterThan32Bytes() {
        MockEnvironment defaultEnv = new MockEnvironment();

        assertThatThrownBy(() -> new JwtService("too-short-secret-24bytes", 86_400_000L, defaultEnv))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("at least 32 bytes");
    }

    @Test
    void allowsBlankSecretInDevProfileUsingDevFallback() {
        MockEnvironment devEnv = new MockEnvironment();
        devEnv.setActiveProfiles("dev");

        JwtService jwtService = new JwtService("", 86_400_000L, devEnv);
        AppUserEntity user = new AppUserEntity();
        user.setId(UUID.randomUUID());
        user.setEmail("examiner@meridia-central.gov");
        user.setFullName("Test Examiner");
        user.setRoleKey(RoleKey.EXAMINER.getKey());

        String token = jwtService.generateToken(user);
        AuthenticatedActor actor = jwtService.parseToken(token);
        assertThat(actor.email()).isEqualTo("examiner@meridia-central.gov");
        assertThat(actor.role()).isEqualTo(RoleKey.EXAMINER);
    }

    @Test
    void rejectsExplicitShortSecretEvenInDevProfile() {
        MockEnvironment devEnv = new MockEnvironment();
        devEnv.setActiveProfiles("dev");

        assertThatThrownBy(() -> new JwtService("short-explicit-key", 86_400_000L, devEnv))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("at least 32 bytes");
    }
}
