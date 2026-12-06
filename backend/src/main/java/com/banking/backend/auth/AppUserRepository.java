package com.banking.backend.auth;

import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface AppUserRepository extends JpaRepository<AppUserEntity, UUID> {
    Optional<AppUserEntity> findByEmailIgnoreCase(String email);
    Optional<AppUserEntity> findByEmailIgnoreCaseAndPortalInstitutionCodeIgnoreCase(String email, String institutionCode);
    List<AppUserEntity> findAllByPortalInstitutionIdOrderByFullNameAsc(UUID portalInstitutionId);
    boolean existsByRoleKey(String roleKey);
    long countByRoleKeyAndActiveTrue(String roleKey);

    /** Lightweight per-request check used by JwtAuthFilter (no jurisdiction fetch). */
    @Query("select u.active as active, u.tokenVersion as tokenVersion from AppUserEntity u where u.id = :id")
    Optional<TokenState> findTokenState(@Param("id") UUID id);

    interface TokenState {
        boolean getActive();

        int getTokenVersion();
    }
}
