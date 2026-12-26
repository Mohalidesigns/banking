import { z } from 'zod'
import { apiFetch } from '@/services/api/apiClient'
import { ROLE_PROFILES } from '@/config/roles'
import { MockAdminService } from '@/services/mock/MockAdminService'
import type {
  AdminService,
  AuditQuery,
  ProvisionUserResult,
  SimulatedDispatch,
  UserQuery,
} from '@/services/contracts/AdminService'
import type { DemoAction, DemoRole } from '@/types/auth'
import type { ActorContext, NotificationCategory } from '@/types/common'
import type {
  AccessReview,
  AdminUser,
  AuditEvent,
  AuditOutcome,
  DepartmentRecord,
  InstitutionCategoryConfig,
  JurisdictionConfig,
  NotificationSubscription,
  PermissionEntry,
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

const AdminUserDtoSchema = z.object({
  id: z.string(),
  staffId: z.string(),
  fullName: z.string(),
  email: z.string(),
  initials: z.string(),
  jobTitle: z.string(),
  roleKey: z.string(),
  roleLabel: z.string(),
  active: z.boolean(),
  mfaEnabled: z.boolean(),
  portalInstitutionCode: z.string().nullable().optional(),
})

const RoleSummaryDtoSchema = z.object({
  key: z.string(),
  label: z.string(),
  institutionRole: z.boolean(),
  assignedUsers: z.number(),
})

const TeamDtoSchema = z.object({
  id: z.string(),
  name: z.string(),
  department: z.string(),
  leadUserId: z.string().nullable().optional(),
  leadName: z.string(),
})

const AuditEventDtoSchema = z.object({
  id: z.string(),
  correlationId: z.string().nullable().optional(),
  actorId: z.string().nullable().optional(),
  actorName: z.string().nullable().optional(),
  actorRole: z.string().nullable().optional(),
  action: z.string(),
  targetType: z.string().nullable().optional(),
  targetId: z.string().nullable().optional(),
  outcome: z.string().nullable().optional(),
  detail: z.string().nullable().optional(),
  occurredAt: z.string(),
})

const PaginatedAuditSchema = z.object({
  items: z.array(AuditEventDtoSchema),
  total: z.number(),
  page: z.number(),
  pageSize: z.number(),
})

function normalizeRole(key: string): DemoRole {
  return key in ROLE_PROFILES ? (key as DemoRole) : 'read-only-supervisor'
}

export function mapAdminUserDto(raw: unknown): AdminUser {
  const dto = AdminUserDtoSchema.parse(raw)
  const role = normalizeRole(dto.roleKey)
  const [firstName, ...rest] = dto.fullName.split(' ')
  const lastName = rest.join(' ') || firstName
  const today = new Date().toISOString().slice(0, 10)
  return {
    id: dto.id,
    firstName,
    lastName,
    displayName: dto.fullName,
    initials: dto.initials,
    staffId: dto.staffId,
    email: dto.email,
    phone: '',
    jobTitle: dto.jobTitle,
    department: dto.portalInstitutionCode ? 'Institution Portal' : 'Banking Supervision',
    userType: dto.portalInstitutionCode ? 'institution-portal' : 'regulator-staff',
    roles: [role],
    permissionProfileId: role,
    jurisdictionIds: [],
    institutionIds: [],
    teamIds: [],
    dataClassificationClearance: 'Confidential',
    accountStatus: dto.active ? 'Active' : 'Suspended',
    mfaStatus: dto.mfaEnabled ? 'Enabled' : 'Not enrolled',
    authenticationMethod: 'Password + TOTP',
    sessionPolicy: '15m access / 14d rotating refresh',
    accountStartDate: today,
    createdDate: today,
    portal: dto.portalInstitutionCode
      ? {
          institutionId: '',
          institutionCode: dto.portalInstitutionCode,
          institutionName: dto.portalInstitutionCode,
        }
      : undefined,
    sessions: [],
    accessReviews: [],
    conflictWarnings: [],
  }
}

export function mapRoleSummaryDto(raw: unknown): RoleRecord {
  const dto = RoleSummaryDtoSchema.parse(raw)
  const role = normalizeRole(dto.key)
  const profile = ROLE_PROFILES[role]
  return {
    id: dto.key,
    role,
    name: dto.label,
    code: dto.key.toUpperCase().replace(/-/g, '_'),
    category: dto.institutionRole ? 'Institution' : role === 'system-administrator' ? 'System' : 'Regulator',
    kind: 'system',
    status: 'Active',
    description: dto.label,
    permissions: profile?.allowedActions ?? [],
    dataScope: profile?.scope ?? 'own-institution',
    canApprove: Boolean(profile?.canApprove),
    canExport: Boolean(profile?.canExport),
    sodRestrictions: profile?.restrictedAreas ?? [],
    assignedUserCount: dto.assignedUsers,
    version: '1.0',
    history: [],
  }
}

export function mapTeamDto(raw: unknown): TeamRecord {
  const dto = TeamDtoSchema.parse(raw)
  return {
    id: dto.id,
    name: dto.name,
    department: dto.department,
    leadName: dto.leadName,
    memberNames: [dto.leadName],
    specialistCapabilities: [],
    institutionIds: [],
    activeExaminationCount: 0,
    workloadScore: 0,
  }
}

function normalizeAuditOutcome(val: string | null | undefined): AuditOutcome {
  if (val === 'Success' || val === 'Failure' || val === 'Denied' || val === 'Simulated') return val
  if (val?.toUpperCase() === 'FAILURE' || val?.toUpperCase() === 'FAILED') return 'Failure'
  if (val?.toUpperCase() === 'DENIED' || val?.toUpperCase() === 'FORBIDDEN') return 'Denied'
  return 'Success'
}

export function mapAuditEventDto(raw: unknown): AuditEvent {
  const dto = AuditEventDtoSchema.parse(raw)
  return {
    id: dto.id,
    reference: dto.id.slice(0, 8).toUpperCase(),
    timestamp: dto.occurredAt,
    actorName: dto.actorName ?? 'System',
    actorRole: dto.actorRole ?? 'system',
    action: dto.action,
    module: dto.targetType ?? 'System',
    recordRef: dto.targetId ?? '',
    outcome: normalizeAuditOutcome(dto.outcome),
    ip: '',
    device: 'Web',
    correlationId: dto.correlationId ?? dto.id,
    detail: dto.detail ?? dto.action,
    changes: [],
  }
}

export class ApiAdminService implements AdminService {
  /** Static config / preference helper for admin sub-pages that do not yet have backend endpoints. */
  private readonly staticConfig = new MockAdminService()

  async listUsers(query: UserQuery = {}): Promise<AdminUser[]> {
    const raw = await apiFetch<unknown[]>('/api/v1/admin/users')
    let rows = raw.map(mapAdminUserDto)
    if (query.role) rows = rows.filter((u) => u.roles.includes(query.role as DemoRole))
    if (query.status) rows = rows.filter((u) => u.accountStatus === query.status)
    if (query.mfaStatus) rows = rows.filter((u) => u.mfaStatus === query.mfaStatus)
    if (query.department) rows = rows.filter((u) => u.department === query.department)
    if (query.search?.trim()) {
      const needle = query.search.trim().toLowerCase()
      rows = rows.filter((u) =>
        `${u.displayName} ${u.email} ${u.staffId} ${u.jobTitle}`.toLowerCase().includes(needle),
      )
    }
    return rows
  }

  async getUser(idOrStaffId: string): Promise<AdminUser | undefined> {
    const all = await this.listUsers()
    return all.find((u) => u.id === idOrStaffId || u.staffId === idOrStaffId)
  }

  async createUser(input: SaveAdminUserInput, _actor: ActorContext): Promise<ProvisionUserResult> {
    const raw = await apiFetch<unknown>('/api/v1/admin/users', {
      method: 'POST',
      body: JSON.stringify({
        fullName: input.displayName,
        email: input.email,
        roleKey: input.roles[0],
        jobTitle: input.jobTitle,
      }),
    })
    const user = mapAdminUserDto(raw)
    return {
      user,
      dispatch: {
        to: user.email,
        subject: 'Your Atheris Reg account has been provisioned',
        label: 'Sent (demo)',
        note: 'Account created on the live backend with a generated temporary password.',
      },
    }
  }

  async updateUser(
    _id: string,
    _patch: Partial<SaveAdminUserInput>,
    _actor: ActorContext,
  ): Promise<AdminUser | undefined> {
    throw new Error('Editing user profiles is not yet supported by the live API.')
  }

  async setAccountStatus(
    id: string,
    status: AdminUser['accountStatus'],
    _actor: ActorContext,
  ): Promise<AdminUser | undefined> {
    const endpoint =
      status === 'Suspended' || status === 'Deactivated'
        ? `/api/v1/admin/users/${encodeURIComponent(id)}/suspend`
        : `/api/v1/admin/users/${encodeURIComponent(id)}/reactivate`
    const raw = await apiFetch<unknown>(endpoint, { method: 'POST' })
    return mapAdminUserDto(raw)
  }

  async resetPassword(_id: string, _actor: ActorContext): Promise<SimulatedDispatch | undefined> {
    throw new Error('Admin-triggered password reset is not yet supported by the live API.')
  }

  async triggerAccessReview(_id: string, _actor: ActorContext): Promise<AccessReview | undefined> {
    throw new Error('Access reviews are not yet supported by the live API.')
  }

  async effectivePermissionsForUser(userId: string): Promise<DemoAction[]> {
    const user = await this.getUser(userId)
    if (!user) return []
    const set = new Set<DemoAction>()
    for (const r of user.roles) {
      for (const a of ROLE_PROFILES[r]?.allowedActions ?? []) set.add(a)
    }
    return Array.from(set)
  }

  async effectivePermissionsForRole(role: DemoRole): Promise<DemoAction[]> {
    return ROLE_PROFILES[role]?.allowedActions ?? []
  }

  async computeConflicts(roles: DemoRole[], userType?: AdminUser['userType']): Promise<string[]> {
    return this.staticConfig.computeConflicts(roles, userType)
  }

  async listRoles(): Promise<RoleRecord[]> {
    const raw = await apiFetch<unknown[]>('/api/v1/admin/roles')
    return raw.map(mapRoleSummaryDto)
  }

  async listPermissionCatalog(): Promise<PermissionEntry[]> {
    return this.staticConfig.listPermissionCatalog()
  }

  async listPermissionOverrides(): Promise<PermissionOverride[]> {
    return []
  }

  async setPermissionOverride(
    _key: DemoAction,
    _role: DemoRole,
    _granted: boolean,
    _actor: ActorContext,
  ): Promise<PermissionOverride[]> {
    throw new Error('Runtime permission overrides are not supported on the live backend.')
  }

  async overrideConflicts(): Promise<string[]> {
    return []
  }

  async listTeams(): Promise<TeamRecord[]> {
    const raw = await apiFetch<unknown[]>('/api/v1/admin/teams')
    return raw.map(mapTeamDto)
  }

  async listDepartments(): Promise<DepartmentRecord[]> {
    const teams = await this.listTeams()
    const byDept = new Map<string, TeamRecord[]>()
    for (const t of teams) {
      const list = byDept.get(t.department) ?? []
      list.push(t)
      byDept.set(t.department, list)
    }
    return Array.from(byDept.entries()).map(([name, deptTeams]) => ({
      id: name.toLowerCase().replace(/\s+/g, '-'),
      name,
      headName: deptTeams[0]?.leadName ?? 'Department Head',
      teamIds: deptTeams.map((t) => t.id),
      description: `${deptTeams.length} supervisory team(s)`,
    }))
  }

  async saveTeam(id: string | null, input: SaveTeamInput, _actor: ActorContext): Promise<TeamRecord> {
    if (id) {
      throw new Error('Updating existing teams is not yet supported by the live API.')
    }
    const raw = await apiFetch<unknown>('/api/v1/admin/teams', {
      method: 'POST',
      body: JSON.stringify({
        name: input.name,
        department: input.department,
        leadName: input.leadName,
      }),
    })
    return mapTeamDto(raw)
  }

  async listWorkflows(): Promise<WorkflowDefinition[]> {
    return this.staticConfig.listWorkflows()
  }

  async addWorkflowState(
    _workflowId: string,
    _label: string,
    _kind: WorkflowState['kind'],
    _actor: ActorContext,
  ): Promise<WorkflowDefinition | undefined> {
    throw new Error('Editing workflow state machines is not yet supported by the live API.')
  }

  async addWorkflowTransition(
    _workflowId: string,
    _transition: Omit<WorkflowTransition, 'id'>,
    _actor: ActorContext,
  ): Promise<WorkflowDefinition | undefined> {
    throw new Error('Editing workflow transitions is not yet supported by the live API.')
  }

  async toggleWorkflowActive(
    _workflowId: string,
    _actor: ActorContext,
  ): Promise<WorkflowDefinition | undefined> {
    throw new Error('Toggling workflow definitions is not yet supported by the live API.')
  }

  async listJurisdictions(): Promise<JurisdictionConfig[]> {
    return this.staticConfig.listJurisdictions()
  }

  async saveJurisdiction(
    _id: string,
    _patch: Partial<JurisdictionConfig>,
    _actor: ActorContext,
  ): Promise<JurisdictionConfig | undefined> {
    throw new Error('Editing jurisdictions is not yet supported by the live API.')
  }

  async listInstitutionCategories(): Promise<InstitutionCategoryConfig[]> {
    return this.staticConfig.listInstitutionCategories()
  }

  async saveInstitutionCategory(
    _id: string | null,
    _patch: Partial<Omit<InstitutionCategoryConfig, 'institutionCount'>> & { name: string },
    _actor: ActorContext,
  ): Promise<InstitutionCategoryConfig> {
    throw new Error('Editing institution categories is not yet supported by the live API.')
  }

  async listAudit(query: AuditQuery = {}, _actor?: ActorContext): Promise<AuditEvent[]> {
    const raw = await apiFetch<unknown>('/api/v1/admin/audit-trail?page=1&pageSize=100')
    const parsed = PaginatedAuditSchema.safeParse(raw)
    const items = parsed.success
      ? parsed.data.items
      : Array.isArray(raw)
        ? raw.map((x) => AuditEventDtoSchema.parse(x))
        : []
    let rows = items.map(mapAuditEventDto)
    if (query.user) rows = rows.filter((e) => e.actorName.toLowerCase().includes(query.user!.toLowerCase()))
    if (query.action) rows = rows.filter((e) => e.action === query.action)
    if (query.module) rows = rows.filter((e) => e.module === query.module)
    if (query.outcome) rows = rows.filter((e) => e.outcome === query.outcome)
    if (query.search?.trim()) {
      const needle = query.search.trim().toLowerCase()
      rows = rows.filter((e) =>
        `${e.action} ${e.actorName} ${e.module} ${e.detail ?? ''}`.toLowerCase().includes(needle),
      )
    }
    return rows
  }

  async getSettings(): Promise<SystemSettings> {
    return this.staticConfig.getSettings()
  }

  async saveSettings(_patch: Partial<SystemSettings>, _actor: ActorContext): Promise<SystemSettings> {
    throw new Error('Persisting system settings is not yet supported by the live API.')
  }

  async toggleFeatureFlag(_flagId: string, _actor: ActorContext): Promise<SystemSettings> {
    throw new Error('Toggling feature flags is not yet supported by the live API.')
  }

  async listSubscriptions(): Promise<NotificationSubscription[]> {
    return this.staticConfig.listSubscriptions()
  }

  async setSubscription(
    category: NotificationCategory,
    patch: Partial<Pick<NotificationSubscription, 'subscribed' | 'channels' | 'quietHours'>>,
    actor: ActorContext,
  ): Promise<NotificationSubscription[]> {
    return this.staticConfig.setSubscription(category, patch, actor)
  }

  async getProfilePrefs(
    userId: string,
  ): Promise<{ notifications: ProfileNotificationPreference[]; appearance: ProfileAppearance }> {
    return this.staticConfig.getProfilePrefs(userId)
  }

  async saveProfilePrefs(
    userId: string,
    prefs: { notifications: ProfileNotificationPreference[]; appearance: ProfileAppearance },
    actor: ActorContext,
  ): Promise<void> {
    return this.staticConfig.saveProfilePrefs(userId, prefs, actor)
  }
}
