package com.banking.backend.auth;

import com.banking.backend.common.exception.ForbiddenActionException;

import java.util.UUID;

public record AuthenticatedActor(
        UUID userId,
        String fullName,
        String email,
        RoleKey role,
        UUID portalInstitutionId,
        String portalInstitutionCode
) {
    public boolean isInstitutionRole() {
        return role.isInstitutionRole();
    }

    public void requireRegulator(String action) {
        if (isInstitutionRole()) {
            throw new ForbiddenActionException(action, role.getKey(),
                    "Institution portal roles cannot perform regulator action: " + action);
        }
    }
}
