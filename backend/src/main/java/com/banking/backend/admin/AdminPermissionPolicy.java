package com.banking.backend.admin;

import com.banking.backend.auth.AuthenticatedActor;
import com.banking.backend.auth.RoleKey;
import com.banking.backend.common.exception.ForbiddenActionException;

/**
 * Enforces Spec §14.3 Separation of Duties for administration actions:
 * - system-administrator owns all admin actions
 * - director-of-supervision holds delegated user/team admin and audit-trail view only
 * - institution roles are refused everything
 */
public final class AdminPermissionPolicy {

    private AdminPermissionPolicy() {}

    public static void requireManageUsers(AuthenticatedActor actor) {
        actor.requireRegulator("manage-users");
        if (actor.role() != RoleKey.SYSTEM_ADMINISTRATOR && actor.role() != RoleKey.DIRECTOR_OF_SUPERVISION) {
            throw new ForbiddenActionException("manage-users", actor.role().getKey(),
                    "Role " + actor.role().getKey() + " is not permitted to manage users");
        }
    }

    public static void requireManageTeams(AuthenticatedActor actor) {
        actor.requireRegulator("manage-teams");
        if (actor.role() != RoleKey.SYSTEM_ADMINISTRATOR && actor.role() != RoleKey.DIRECTOR_OF_SUPERVISION) {
            throw new ForbiddenActionException("manage-teams", actor.role().getKey(),
                    "Role " + actor.role().getKey() + " is not permitted to manage teams");
        }
    }

    public static void requireViewAuditTrail(AuthenticatedActor actor) {
        actor.requireRegulator("view-audit-trail");
        if (actor.role() != RoleKey.SYSTEM_ADMINISTRATOR && actor.role() != RoleKey.DIRECTOR_OF_SUPERVISION) {
            throw new ForbiddenActionException("view-audit-trail", actor.role().getKey(),
                    "Role " + actor.role().getKey() + " is not permitted to view the audit trail");
        }
    }

    public static void requireSystemAdmin(AuthenticatedActor actor, String action) {
        actor.requireRegulator(action);
        if (actor.role() != RoleKey.SYSTEM_ADMINISTRATOR) {
            throw new ForbiddenActionException(action, actor.role().getKey(),
                    "Only System Administrator can perform " + action);
        }
    }
}
