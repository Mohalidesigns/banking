package com.banking.backend.common.config;

import com.banking.backend.auth.AuthenticatedActor;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.data.domain.AuditorAware;
import org.springframework.data.jpa.repository.config.EnableJpaAuditing;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;

import java.util.Optional;
import java.util.UUID;

@Configuration
@EnableJpaAuditing(auditorAwareRef = "currentUserAuditor")
public class JpaAuditingConfig {

    /** Supplies the signed-in user's id for {@code @CreatedBy} (maker-checker). */
    @Bean
    public AuditorAware<UUID> currentUserAuditor() {
        return () -> {
            Authentication auth = SecurityContextHolder.getContext().getAuthentication();
            if (auth != null && auth.getPrincipal() instanceof AuthenticatedActor actor) {
                return Optional.ofNullable(actor.userId());
            }
            return Optional.empty();
        };
    }
}
