/**
 * Mutable admin repository (Spec §14, §17.4, Phase 6A). Holds the
 * prototype-session state for user administration, role/permission overrides,
 * teams, workflow edits, jurisdiction/category configuration, system settings,
 * notification subscriptions and the illustrative audit trail. Seeded from
 * `admin.fixture.ts`, which DERIVES everything from the ONE §19 story-world —
 * there is no parallel user or role dataset. All mutations are session-only
 * and `reset()` restores the initial demo dataset (registered in
 * demoDataReset).
 */
import { demoUuid } from '@/mocks/fixtures/demoIds'
import {
  ADMIN_USERS,
  AUDIT_SEED,
  DEFAULT_SYSTEM_SETTINGS,
  DEPARTMENTS,
  INSTITUTION_CATEGORY_CONFIGS,
  JURISDICTION_CONFIGS,
  NOTIFICATION_SUBSCRIPTIONS,
  PERMISSION_CATALOG,
  ROLE_RECORDS,
  TEAM_RECORDS,
  WORKFLOWS,
} from '@/mocks/fixtures/admin.fixture'
import { ROLE_PROFILES } from '@/config/roles'
import {
  DEMO_ROLE_LABELS,
  isInstitutionRole,
  type DemoAction,
  type DemoRole,
} from '@/types/auth'
import type {
  AccessReview,
  AdminUser,
  AuditEvent,
  AuditOutcome,
  DepartmentRecord,
  InstitutionCategoryConfig,
  JurisdictionConfig,
  NotificationSubscription,
  PermissionOverride,
  ProfileAppearance,
  ProfileNotificationPreference,
  RoleRecord,
  SaveAdminUserInput,
  SaveTeamInput,
  SystemSettings,
  TeamRecord,
  WorkflowDefinition,
  WorkflowState,
  WorkflowTransition,
} from '@/types/admin'
import type { NotificationCategory } from '@/types/common'

const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T

let users: AdminUser[] = clone(ADMIN_USERS)
let teams: TeamRecord[] = clone(TEAM_RECORDS)
let departments: DepartmentRecord[] = clone(DEPARTMENTS)
let workflows: WorkflowDefinition[] = clone(WORKFLOWS)
let jurisdictions: JurisdictionConfig[] = clone(JURISDICTION_CONFIGS)
let categories: InstitutionCategoryConfig[] = clone(INSTITUTION_CATEGORY_CONFIGS)
let settings: SystemSettings = clone(DEFAULT_SYSTEM_SETTINGS)
let subscriptions: NotificationSubscription[] = clone(NOTIFICATION_SUBSCRIPTIONS)
let overrides: PermissionOverride[] = []
let audit: AuditEvent[] = clone(AUDIT_SEED)
let profilePrefs: Record<string, { notifications: ProfileNotificationPreference[]; appearance: ProfileAppearance }> = {}

let auditSeq = AUDIT_SEED.length
let userSeq = ADMIN_USERS.length

// -- audit -------------------------------------------------------------------

function recordAudit(input: {
  actorName: string
  actorRole: string
  action: string
  module: string
  recordRef: string
  recordLink?: string
  institutionName?: string
  outcome: AuditOutcome
  correlationId?: string
  detail?: string
  changes?: AuditEvent['changes']
}): AuditEvent {
  auditSeq += 1
  const event: AuditEvent = {
    id: demoUuid(14, 900 + auditSeq),
    reference: `AUD-2026-${String(auditSeq + 1).padStart(4, '0')}`,
    timestamp: new Date().toISOString(),
    actorName: input.actorName,
    actorRole: input.actorRole,
    action: input.action,
    module: input.module,
    recordRef: input.recordRef,
    recordLink: input.recordLink,
    institutionName: input.institutionName,
    ip: '10.20.0.42',
    device: 'Prototype session (this browser)',
    outcome: input.outcome,
    correlationId: input.correlationId ?? `corr-session-${auditSeq}`,
    detail: input.detail,
    changes: input.changes,
    fromSession: true,
  }
  audit.unshift(event)
  return event
}

// -- permissions -------------------------------------------------------------

const overrideFor = (key: DemoAction): PermissionOverride | undefined =>
  overrides.find((o) => o.key === key)

function roleHolds(role: DemoRole, key: DemoAction): boolean {
  const base = ROLE_PROFILES[role].allowedActions.includes(key)
  const o = overrideFor(key)
  if (!o) return base
  if (o.revokedRoles.includes(role)) return false
  if (o.grantedRoles.includes(role)) return true
  return base
}

export const adminRepository = {
  // -- §14.1/§14.2 users ---------------------------------------------------
  listUsers(): AdminUser[] {
    return [...users]
  },

  getUser(idOrStaffId: string): AdminUser | undefined {
    return users.find((u) => u.id === idOrStaffId || u.staffId === idOrStaffId)
  },

  createUser(input: SaveAdminUserInput): AdminUser {
    userSeq += 1
    const displayName = input.displayName || `${input.firstName} ${input.lastName}`
    const created: AdminUser = {
      ...clone(input),
      id: demoUuid(14, 1000 + userSeq),
      displayName,
      initials: `${input.firstName.charAt(0)}${input.lastName.charAt(0)}`.toUpperCase(),
      lastLogin: undefined,
      createdDate: new Date().toISOString().slice(0, 10),
      accessReviewDate: undefined,
      sessions: [],
      accessReviews: [],
      provisional: true,
      conflictWarnings: adminRepository.computeConflicts(input.roles, input.userType),
    }
    users.push(created)
    recordAudit({
      actorName: 'System (demo provisioning)',
      actorRole: 'User Management',
      action: 'Demo user provisioned',
      module: 'User Access & Administration',
      recordRef: created.staffId,
      recordLink: `/app/admin/users/${created.id}`,
      outcome: 'Simulated',
      correlationId: `corr-access-${created.id.slice(-6)}`,
      detail: `${displayName} provisioned in the prototype session. Provisioning email simulated — nothing real is sent (§17.4).`,
    })
    return created
  },

  updateUser(id: string, patch: Partial<SaveAdminUserInput>): AdminUser | undefined {
    const user = users.find((u) => u.id === id)
    if (!user) return undefined
    const before = { roles: [...user.roles], status: user.accountStatus, teams: [...user.teamIds], institutions: [...user.institutionIds] }
    Object.assign(user, clone(patch))
    if (patch.firstName || patch.lastName) {
      user.displayName = patch.displayName || `${user.firstName} ${user.lastName}`
      user.initials = `${user.firstName.charAt(0)}${user.lastName.charAt(0)}`.toUpperCase()
    }
    const changes: AuditEvent['changes'] = []
    if (JSON.stringify(before.roles) !== JSON.stringify(user.roles))
      changes.push({ field: 'roles', before: before.roles.map((r) => DEMO_ROLE_LABELS[r]).join(', '), after: user.roles.map((r) => DEMO_ROLE_LABELS[r]).join(', ') })
    if (before.status !== user.accountStatus) changes.push({ field: 'accountStatus', before: before.status, after: user.accountStatus })
    if (JSON.stringify(before.teams) !== JSON.stringify(user.teamIds)) changes.push({ field: 'teams', before: `${before.teams.length} team(s)`, after: `${user.teamIds.length} team(s)` })
    if (JSON.stringify(before.institutions) !== JSON.stringify(user.institutionIds))
      changes.push({ field: 'institutionScope', before: `${before.institutions.length} institution(s)`, after: `${user.institutionIds.length} institution(s)` })
    recordAudit({
      actorName: 'System (demo provisioning)',
      actorRole: 'User Management',
      action: 'Demo user updated',
      module: 'User Access & Administration',
      recordRef: user.staffId,
      recordLink: `/app/admin/users/${user.id}`,
      outcome: 'Simulated',
      correlationId: `corr-access-${user.id.slice(-6)}`,
      changes: changes.length > 0 ? changes : undefined,
    })
    return user
  },

  setAccountStatus(id: string, status: AdminUser['accountStatus']): AdminUser | undefined {
    const user = users.find((u) => u.id === id)
    if (!user) return undefined
    const before = user.accountStatus
    user.accountStatus = status
    recordAudit({
      actorName: 'System (demo provisioning)',
      actorRole: 'User Management',
      action: status === 'Suspended' ? 'Demo account suspended' : 'Demo account reactivated',
      module: 'User Access & Administration',
      recordRef: user.staffId,
      recordLink: `/app/admin/users/${user.id}`,
      outcome: 'Simulated',
      changes: [{ field: 'accountStatus', before, after: status }],
      detail: 'Session-only demo state; the account was never really disabled or enabled.',
    })
    return user
  },

  /** Simulated password reset (§17.4 — never a real email). */
  resetPassword(id: string): { user: AdminUser; simulatedEmailTo: string } | undefined {
    const user = users.find((u) => u.id === id)
    if (!user) return undefined
    recordAudit({
      actorName: 'System (demo provisioning)',
      actorRole: 'User Management',
      action: 'Password reset triggered (simulated)',
      module: 'User Access & Administration',
      recordRef: user.staffId,
      recordLink: `/app/admin/users/${user.id}`,
      outcome: 'Simulated',
      detail: `Reset email to ${user.email} SIMULATED — no real communication is sent (§17.4).`,
    })
    return { user, simulatedEmailTo: user.email }
  },

  /** Simulated access review (§14.2). */
  triggerAccessReview(id: string, reviewerName: string): AccessReview | undefined {
    const user = users.find((u) => u.id === id)
    if (!user) return undefined
    const review: AccessReview = {
      id: demoUuid(14, 1100 + user.accessReviews.length),
      reviewDate: new Date().toISOString().slice(0, 10),
      reviewerName,
      outcome: 'Scheduled',
      note: 'Simulated access recertification scheduled in the prototype session (§17.4).',
    }
    user.accessReviews.push(review)
    user.accessReviewDate = review.reviewDate
    recordAudit({
      actorName: reviewerName,
      actorRole: 'User Management',
      action: 'Access review triggered (simulated)',
      module: 'User Access & Administration',
      recordRef: user.staffId,
      recordLink: `/app/admin/users/${user.id}`,
      outcome: 'Simulated',
    })
    return review
  },

  computeConflicts(roles: DemoRole[], userType?: AdminUser['userType']): string[] {
    const warnings: string[] = []
    const institutionRoles = roles.filter(isInstitutionRole)
    const regulatorRoles = roles.filter((r) => !isInstitutionRole(r))
    if (institutionRoles.length > 0 && regulatorRoles.length > 0)
      warnings.push('Segregation of duties: regulator and institution roles must never be combined on one account.')
    if (roles.length > 1 && roles.some((r) => ROLE_PROFILES[r].canApprove) && roles.some((r) => !ROLE_PROFILES[r].canApprove))
      warnings.push('Mixed approval authority: at least one assigned role cannot approve — effective approval rights come from the approving role only.')
    if (userType === 'read-only-observer' && roles.some((r) => ROLE_PROFILES[r].allowedActions.length > 1))
      warnings.push('A read-only observer is being granted a role with write permissions.')
    return warnings
  },

  /** Effective permission keys for a user (union over assigned roles + session overrides). */
  effectivePermissionsForUser(user: AdminUser): DemoAction[] {
    const set = new Set<DemoAction>()
    user.roles.forEach((role) => {
      PERMISSION_CATALOG.forEach((p) => {
        if (roleHolds(role, p.key)) set.add(p.key)
      })
    })
    return [...set]
  },

  effectivePermissionsForRole(role: DemoRole): DemoAction[] {
    return PERMISSION_CATALOG.filter((p) => roleHolds(role, p.key)).map((p) => p.key)
  },

  // -- §14.3/§14.4 roles & permissions --------------------------------------
  listRoles(): RoleRecord[] {
    return ROLE_RECORDS.map((r) => {
      const permissions = adminRepository.effectivePermissionsForRole(r.role)
      const assignedUserCount = users.filter((u) => u.roles.includes(r.role)).length
      return { ...clone(r), permissions, assignedUserCount }
    })
  },

  roleHolds,

  listOverrides(): PermissionOverride[] {
    return clone(overrides)
  },

  /** Session-only permission toggle (§14.4 bulk toggle). */
  setOverride(key: DemoAction, role: DemoRole, granted: boolean): void {
    let o = overrides.find((x) => x.key === key)
    if (!o) {
      o = { key, grantedRoles: [], revokedRoles: [] }
      overrides.push(o)
    }
    const base = ROLE_PROFILES[role].allowedActions.includes(key)
    o.grantedRoles = o.grantedRoles.filter((r) => r !== role)
    o.revokedRoles = o.revokedRoles.filter((r) => r !== role)
    // Only record a deviation from the §19 baseline.
    if (granted && !base) o.grantedRoles.push(role)
    if (!granted && base) o.revokedRoles.push(role)
    recordAudit({
      actorName: 'System (demo configuration)',
      actorRole: 'Permissions Management',
      action: granted ? 'Permission granted (session-only)' : 'Permission revoked (session-only)',
      module: 'User Access & Administration',
      recordRef: `${key} / ${DEMO_ROLE_LABELS[role]}`,
      recordLink: '/app/admin/permissions',
      outcome: 'Simulated',
      detail: 'Session-only change to the §19 demo matrix — the baseline is restored on Reset Demo Data.',
    })
  },

  /** SoD conflicts introduced by session overrides (e.g. review tier approving). */
  overrideConflicts(): string[] {
    const conflicts: string[] = []
    overrides.forEach((o) => {
      o.grantedRoles.forEach((role) => {
        if (o.key.startsWith('approve-') && !ROLE_PROFILES[role].canApprove)
          conflicts.push(`${DEMO_ROLE_LABELS[role]} was granted "${o.key}" but is a review-tier role that must never approve (§19).`)
        if (role === 'system-administrator' && ['approve-enforcement', 'approve-reports', 'approve-finding'].includes(o.key))
          conflicts.push(`System Administrator was granted a supervisory approval ("${o.key}") — separation of duties violation (§14.3).`)
      })
    })
    return conflicts
  },

  // -- §14.5 teams -----------------------------------------------------------
  listTeams(): TeamRecord[] {
    return [...teams]
  },

  listDepartments(): DepartmentRecord[] {
    return [...departments]
  },

  saveTeam(id: string | null, input: SaveTeamInput): TeamRecord {
    if (id) {
      const team = teams.find((t) => t.id === id)
      if (team) {
        Object.assign(team, clone(input))
        recordAudit({
          actorName: 'System (demo configuration)', actorRole: 'Teams & Departments', action: 'Team updated',
          module: 'User Access & Administration', recordRef: team.name, recordLink: '/app/admin/teams', outcome: 'Simulated',
        })
        return team
      }
    }
    const created: TeamRecord = {
      id: demoUuid(14, 1200 + teams.length),
      ...clone(input),
      activeExaminationCount: 0,
      workloadScore: 20,
      provisional: true,
    }
    teams.push(created)
    recordAudit({
      actorName: 'System (demo configuration)', actorRole: 'Teams & Departments', action: 'Team created',
      module: 'User Access & Administration', recordRef: created.name, recordLink: '/app/admin/teams', outcome: 'Simulated',
    })
    return created
  },

  // -- §14.6 workflows -------------------------------------------------------
  listWorkflows(): WorkflowDefinition[] {
    return [...workflows]
  },

  getWorkflow(id: string): WorkflowDefinition | undefined {
    return workflows.find((w) => w.id === id)
  },

  addWorkflowState(workflowId: string, label: string, kind: WorkflowState['kind']): WorkflowDefinition | undefined {
    const w = workflows.find((x) => x.id === workflowId)
    if (!w) return undefined
    w.states.push({ id: `${w.name.slice(0, 3).toUpperCase()}-S${w.states.length + 1}`, label, kind })
    w.modified = true
    return w
  },

  addWorkflowTransition(workflowId: string, t: Omit<WorkflowTransition, 'id'>): WorkflowDefinition | undefined {
    const w = workflows.find((x) => x.id === workflowId)
    if (!w) return undefined
    w.transitions.push({ ...clone(t), id: `${w.name.slice(0, 3).toUpperCase()}-T${w.transitions.length + 1}` })
    w.modified = true
    return w
  },

  toggleWorkflowActive(workflowId: string): WorkflowDefinition | undefined {
    const w = workflows.find((x) => x.id === workflowId)
    if (!w) return undefined
    w.active = !w.active
    w.modified = true
    return w
  },

  // -- §14.7/§14.8 jurisdictions & categories --------------------------------
  listJurisdictions(): JurisdictionConfig[] {
    return [...jurisdictions]
  },

  saveJurisdiction(id: string, patch: Partial<JurisdictionConfig>): JurisdictionConfig | undefined {
    const j = jurisdictions.find((x) => x.id === id)
    if (!j) return undefined
    Object.assign(j, clone(patch))
    recordAudit({
      actorName: 'System (demo configuration)', actorRole: 'Jurisdiction Configuration', action: 'Jurisdiction updated',
      module: 'User Access & Administration', recordRef: j.code, recordLink: '/app/admin/jurisdictions', outcome: 'Simulated',
    })
    return j
  },

  listCategories(): InstitutionCategoryConfig[] {
    return [...categories]
  },

  saveCategory(id: string | null, patch: Partial<Omit<InstitutionCategoryConfig, 'institutionCount'>> & { name: string }): InstitutionCategoryConfig {
    if (id) {
      const c = categories.find((x) => x.id === id)
      if (c) {
        Object.assign(c, clone(patch))
        return c
      }
    }
    const created: InstitutionCategoryConfig = {
      id: demoUuid(14, 1300 + categories.length),
      name: patch.name,
      code: patch.code ?? patch.name.slice(0, 3).toUpperCase(),
      description: patch.description ?? 'Custom category configured in the prototype session.',
      institutionCount: 0,
      status: patch.status ?? 'Active',
      provisional: true,
    }
    categories.push(created)
    recordAudit({
      actorName: 'System (demo configuration)', actorRole: 'Institution Categories', action: 'Category created',
      module: 'User Access & Administration', recordRef: created.name, recordLink: '/app/admin/institution-categories', outcome: 'Simulated',
    })
    return created
  },

  // -- §14.9 audit trail ------------------------------------------------------
  listAudit(): AuditEvent[] {
    return [...audit].sort((a, b) => b.timestamp.localeCompare(a.timestamp))
  },

  recordAudit,

  // -- §14.10 settings ----------------------------------------------------------
  getSettings(): SystemSettings {
    return clone(settings)
  },

  saveSettings(patch: Partial<SystemSettings>): SystemSettings {
    settings = { ...settings, ...clone(patch) }
    recordAudit({
      actorName: 'System (demo configuration)', actorRole: 'System Settings', action: 'System settings updated',
      module: 'System', recordRef: 'SETTINGS', recordLink: '/app/admin/settings', outcome: 'Simulated',
    })
    return clone(settings)
  },

  toggleFeatureFlag(flagId: string): SystemSettings {
    const flag = settings.featureFlags.find((f) => f.id === flagId)
    if (flag) {
      flag.enabled = !flag.enabled
      recordAudit({
        actorName: 'System (demo configuration)', actorRole: 'System Settings', action: `Feature flag ${flag.enabled ? 'enabled' : 'disabled'}`,
        module: 'System', recordRef: flag.key, recordLink: '/app/admin/settings', outcome: 'Simulated',
        changes: [{ field: 'enabled', before: String(!flag.enabled), after: String(flag.enabled) }],
      })
    }
    return clone(settings)
  },

  // -- §16 notification subscriptions -------------------------------------------
  listSubscriptions(): NotificationSubscription[] {
    return clone(subscriptions)
  },

  setSubscription(category: NotificationCategory, patch: Partial<Pick<NotificationSubscription, 'subscribed' | 'channels' | 'quietHours'>>): NotificationSubscription[] {
    const s = subscriptions.find((x) => x.category === category)
    if (s) Object.assign(s, clone(patch))
    return clone(subscriptions)
  },

  // -- §14.11 profile preferences -------------------------------------------------
  getProfilePrefs(userId: string): { notifications: ProfileNotificationPreference[]; appearance: ProfileAppearance } {
    if (!profilePrefs[userId]) {
      profilePrefs[userId] = {
        notifications: subscriptions.map((s) => ({ category: s.category, email: s.subscribed && s.channels.includes('email (simulated)'), inApp: s.subscribed })),
        appearance: { density: 'Comfortable', reduceMotion: false, highContrast: false },
      }
    }
    return clone(profilePrefs[userId])
  },

  saveProfilePrefs(
    userId: string,
    prefs: { notifications: ProfileNotificationPreference[]; appearance: ProfileAppearance },
  ): void {
    profilePrefs[userId] = clone(prefs)
  },

  // -- §17.4 reset -----------------------------------------------------------------
  reset(): void {
    users = clone(ADMIN_USERS)
    teams = clone(TEAM_RECORDS)
    departments = clone(DEPARTMENTS)
    workflows = clone(WORKFLOWS)
    jurisdictions = clone(JURISDICTION_CONFIGS)
    categories = clone(INSTITUTION_CATEGORY_CONFIGS)
    settings = clone(DEFAULT_SYSTEM_SETTINGS)
    subscriptions = clone(NOTIFICATION_SUBSCRIPTIONS)
    overrides = []
    audit = clone(AUDIT_SEED)
    profilePrefs = {}
    auditSeq = AUDIT_SEED.length
    userSeq = ADMIN_USERS.length
  },
}
