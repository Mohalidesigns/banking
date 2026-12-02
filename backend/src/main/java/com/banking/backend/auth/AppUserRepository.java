package com.banking.backend.auth;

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
}
