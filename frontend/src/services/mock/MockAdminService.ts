import { USE_LIVE_API } from '@/services/api/apiClient'
import { createApiAdminService } from '@/services/api/ApiAdminService'
import { adminRepository } from '@/mocks/repositories/adminRepository'
import { notificationRepository } from '@/mocks/repositories/notificationRepository'
import { PERMISSION_CATALOG } from '@/mocks/fixtures/admin.fixture'
import type { AdminService, AuditQuery, ProvisionUserResult, SimulatedDispatch, UserQuery } from '@/services/contracts/AdminService'
import { assertCan, assertRegulator } from '@/services/mock/gating'
import { latency } from '@/services/mock/latency'
import { DEMO_ROLE_LABELS } from '@/types/auth'
import type { ActorContext } from '@/types/common'
import type { AdminUser, AuditEvent } from '@/types/admin'

/**
 * Mock user access management & system administration service (Spec §14,
 * §19, Phase 6A). Gating through the §19 tiers:
 * - `manage-users` / `manage-teams` — system administrator + delegated
 *   director administration (§14.4);
 * - `manage-roles` / `manage-permissions` / `configure-*` /
 *   `manage-system-settings` / `manage-notification-settings` — system
 *   administrator only (separation of duties, §14.3);
 * - `view-audit-trail` — administrator + director;
 * - `manage-own-profile` — every regulator role, for its own record only.
 * Institution roles are refused every mutation (assertRegulator). Simulated
 * provisioning emails / dispatches always carry the §17.4 honesty label
 * 'Sent (demo)' — no real communication ever happens.
 */

const DISPATCH_NOTE =
  'Simulated dispatch — no real email, SMS or notification was sent. Prototype session only (§17.4).'

function simulatedDispatch(to: string, subject: string): SimulatedDispatch {
  return { to, subject, label: 'Sent (demo)', note: DISPATCH_NOTE }
}

const matchesQuery = (u: AdminUser, q: UserQuery): boolean => {
  const search = q.search?.trim().toLowerCase()
  return (
    (!q.department || u.department === q.department) &&
    (!q.role || u.roles.includes(q.role)) &&
    (!q.status || u.accountStatus === q.status) &&
    (!q.institutionId || u.institutionIds.includes(q.institutionId) || u.portal?.institutionId === q.institutionId) &&
    (!q.mfaStatus || u.mfaStatus === q.mfaStatus) &&
    (!search ||
      `${u.displayName} ${u.email} ${u.staffId} ${u.jobTitle} ${u.department}`.toLowerCase().includes(search))
  )
}

const matchesAudit = (e: AuditEvent, q: AuditQuery): boolean => {
  const search = q.search?.trim().toLowerCase()
  return (
    (!q.user || e.actorName === q.user) &&
    (!q.action || e.action === q.action) &&
    (!q.module || e.module === q.module) &&
    (!q.outcome || e.outcome === q.outcome) &&
    (!q.institution || e.institutionName === q.institution) &&
    (!q.fromDate || e.timestamp.slice(0, 10) >= q.fromDate) &&
    (!q.toDate || e.timestamp.slice(0, 10) <= q.toDate) &&
    (!search ||
      `${e.reference} ${e.actorName} ${e.action} ${e.module} ${e.recordRef} ${e.detail ?? ''}`
        .toLowerCase()
        .includes(search))
  )
}

export class MockAdminService implements AdminService {
  // -- §14.1 / §14.2 users ----------------------------------------------------

  async listUsers(query: UserQuery = {}): Promise<AdminUser[]> {
    await latency()
    return adminRepository.listUsers().filter((u) => matchesQuery(u, query))
  }

  async getUser(idOrStaffId: string): Promise<AdminUser | undefined> {
    await latency()
    return adminRepository.getUser(idOrStaffId)
  }

  async createUser(input: Parameters<AdminService['createUser']>[0], actor: ActorContext): Promise<ProvisionUserResult> {
    assertRegulator(actor, 'manage-users')
    await latency()
    const user = adminRepository.createUser(input)
    notificationRepository.push({
      category: 'system',
      severity: 'info',
      title: `Demo user provisioned — ${user.displayName}`,
      body: `${user.staffId} (${DEMO_ROLE_LABELS[user.roles[0]]}) was provisioned in the prototype session. Provisioning email simulated — nothing real is sent (§17.4).`,
      link: `/app/admin/users/${user.id}`,
    })
    return {
      user,
      dispatch: simulatedDispatch(
        user.email,
        'Your Atheris Reg demo access is ready',
      ),
    }
  }

  async updateUser(id: string, patch: Partial<Parameters<AdminService['createUser']>[0]>, actor: ActorContext) {
    assertRegulator(actor, 'manage-users')
    await latency()
    return adminRepository.updateUser(id, patch)
  }

  async setAccountStatus(id: string, status: AdminUser['accountStatus'], actor: ActorContext) {
    assertRegulator(actor, 'manage-users')
    await latency()
    const user = adminRepository.setAccountStatus(id, status)
    if (user) {
      notificationRepository.push({
        category: 'system',
        severity: status === 'Suspended' ? 'warning' : 'info',
        title: `Demo account ${status.toLowerCase()} — ${user.displayName}`,
        body: `${user.staffId} is now ${status} in the prototype session only (§17.4). No real account was changed.`,
        link: `/app/admin/users/${user.id}`,
      })
    }
    return user
  }

  async resetPassword(id: string, actor: ActorContext): Promise<SimulatedDispatch | undefined> {
    assertRegulator(actor, 'manage-users')
    await latency()
    const result = adminRepository.resetPassword(id)
    if (!result) return undefined
    return simulatedDispatch(result.simulatedEmailTo, 'Reset your Atheris Reg demo password')
  }

  async triggerAccessReview(id: string, actor: ActorContext) {
    assertRegulator(actor, 'manage-users')
    await latency()
    return adminRepository.triggerAccessReview(id, actor.actorName)
  }

  async effectivePermissionsForUser(userId: string) {
    await latency()
    const user = adminRepository.getUser(userId)
    return user ? adminRepository.effectivePermissionsForUser(user) : []
  }

  async effectivePermissionsForRole(role: Parameters<AdminService['effectivePermissionsForRole']>[0]) {
    await latency()
    return adminRepository.effectivePermissionsForRole(role)
  }

  async computeConflicts(roles: Parameters<AdminService['computeConflicts']>[0], userType?: AdminUser['userType']) {
    await latency()
    return adminRepository.computeConflicts(roles, userType)
  }

  // -- §14.3 / §14.4 roles & permissions ---------------------------------------

  async listRoles() {
    await latency()
    return adminRepository.listRoles()
  }

  async listPermissionCatalog() {
    await latency()
    return PERMISSION_CATALOG
  }

  async listPermissionOverrides() {
    await latency()
    return adminRepository.listOverrides()
  }

  async setPermissionOverride(
    key: Parameters<AdminService['setPermissionOverride']>[0],
    role: Parameters<AdminService['setPermissionOverride']>[1],
    granted: boolean,
    actor: ActorContext,
  ) {
    assertRegulator(actor, 'manage-permissions')
    await latency()
    adminRepository.setOverride(key, role, granted)
    return adminRepository.listOverrides()
  }

  async overrideConflicts() {
    await latency()
    return adminRepository.overrideConflicts()
  }

  // -- §14.5 teams ----------------------------------------------------------------

  async listTeams() {
    await latency()
    return adminRepository.listTeams()
  }

  async listDepartments() {
    await latency()
    return adminRepository.listDepartments()
  }

  async saveTeam(id: string | null, input: Parameters<AdminService['saveTeam']>[1], actor: ActorContext) {
    assertRegulator(actor, 'manage-teams')
    await latency()
    return adminRepository.saveTeam(id, input)
  }

  // -- §14.6 workflows ----------------------------------------------------------------

  async listWorkflows() {
    await latency()
    return adminRepository.listWorkflows()
  }

  async addWorkflowState(workflowId: string, label: string, kind: Parameters<AdminService['addWorkflowState']>[2], actor: ActorContext) {
    assertRegulator(actor, 'configure-workflows')
    await latency()
    return adminRepository.addWorkflowState(workflowId, label, kind)
  }

  async addWorkflowTransition(workflowId: string, transition: Parameters<AdminService['addWorkflowTransition']>[1], actor: ActorContext) {
    assertRegulator(actor, 'configure-workflows')
    await latency()
    return adminRepository.addWorkflowTransition(workflowId, transition)
  }

  async toggleWorkflowActive(workflowId: string, actor: ActorContext) {
    assertRegulator(actor, 'configure-workflows')
    await latency()
    return adminRepository.toggleWorkflowActive(workflowId)
  }

  // -- §14.7 / §14.8 jurisdictions & categories ------------------------------------------

  async listJurisdictions() {
    await latency()
    return adminRepository.listJurisdictions()
  }

  async saveJurisdiction(id: string, patch: Parameters<AdminService['saveJurisdiction']>[1], actor: ActorContext) {
    assertRegulator(actor, 'configure-jurisdictions')
    await latency()
    return adminRepository.saveJurisdiction(id, patch)
  }

  async listInstitutionCategories() {
    await latency()
    return adminRepository.listCategories()
  }

  async saveInstitutionCategory(id: string | null, patch: Parameters<AdminService['saveInstitutionCategory']>[1], actor: ActorContext) {
    assertRegulator(actor, 'configure-institution-categories')
    await latency()
    return adminRepository.saveCategory(id, patch)
  }

  // -- §14.9 audit trail ---------------------------------------------------------------------

  async listAudit(query: AuditQuery = {}, actor?: ActorContext): Promise<AuditEvent[]> {
    await latency()
    // The audit trail is restricted (administrator + director). Reads are
    // gated when an actor context is supplied; UI screens gate up-front.
    if (actor) assertCan(actor, 'view-audit-trail')
    return adminRepository.listAudit().filter((e) => matchesAudit(e, query))
  }

  // -- §14.10 system settings --------------------------------------------------------------------

  async getSettings() {
    await latency()
    return adminRepository.getSettings()
  }

  async saveSettings(patch: Parameters<AdminService['saveSettings']>[0], actor: ActorContext) {
    assertRegulator(actor, 'manage-system-settings')
    await latency()
    return adminRepository.saveSettings(patch)
  }

  async toggleFeatureFlag(flagId: string, actor: ActorContext) {
    assertRegulator(actor, 'manage-system-settings')
    await latency()
    return adminRepository.toggleFeatureFlag(flagId)
  }

  // -- §16 notification subscriptions ----------------------------------------------------------------

  async listSubscriptions() {
    await latency()
    return adminRepository.listSubscriptions()
  }

  async setSubscription(
    category: Parameters<AdminService['setSubscription']>[0],
    patch: Parameters<AdminService['setSubscription']>[1],
    actor: ActorContext,
  ) {
    assertRegulator(actor, 'manage-notification-settings')
    await latency()
    return adminRepository.setSubscription(category, patch)
  }

  // -- §14.11 profile preferences ---------------------------------------------------------------------

  async getProfilePrefs(userId: string) {
    await latency()
    return adminRepository.getProfilePrefs(userId)
  }

  async saveProfilePrefs(
    userId: string,
    prefs: Parameters<AdminService['saveProfilePrefs']>[1],
    actor: ActorContext,
  ): Promise<void> {
    assertRegulator(actor, 'manage-own-profile')
    // A user may only edit their own preferences unless they administer users.
    if (userId !== actor.actorId) assertCan(actor, 'manage-users')
    await latency()
    adminRepository.saveProfilePrefs(userId, prefs)
  }
}

export const adminService: AdminService = USE_LIVE_API
  ? createApiAdminService(new MockAdminService())
  : new MockAdminService()
