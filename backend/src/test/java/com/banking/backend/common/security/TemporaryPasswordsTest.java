package com.banking.backend.common.security;

import org.junit.jupiter.api.Test;

import java.util.HashSet;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;

class TemporaryPasswordsTest {

    @Test
    void generatesStrongUniquePasswords() {
        Set<String> seen = new HashSet<>();
        for (int i = 0; i < 500; i++) {
            String pw = TemporaryPasswords.generate();
            assertThat(pw).hasSize(TemporaryPasswords.LENGTH);
            assertThat(pw).containsPattern("[A-Z]").containsPattern("[a-z]")
                    .containsPattern("[0-9]").containsPattern("[^A-Za-z0-9]");
            seen.add(pw);
        }
        assertThat(seen).hasSize(500);
    }
}
