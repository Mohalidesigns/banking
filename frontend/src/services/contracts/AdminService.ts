import type { ActorContext } from '@/types/common'
import type { NotificationCategory } from '@/types/common'
import type { DemoAction, DemoRole } from '@/types/auth'
import type {
  AccessReview,
  AdminUser,
  AuditEvent,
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

/** §17.4 honesty wrapper for simulated provisioning emails / dispatches. */
export interface SimulatedDispatch {
  to: string
  subject: string
  /** Always 'Sent (demo)' — never pretends a real communication happened. */
  label: 'Sent (demo)'
  note: string
}

export interface ProvisionUserResult {
  user: AdminUser
  dispatch: SimulatedDispatch
}

export interface UserQuery {
  search?: string
  department?: string
  role?: DemoRole | ''
  status?: string
  institutionId?: string
  mfaStatus?: string
}

export interface AuditQuery {
  search?: string
  user?: string
  action?: string
  module?: string
  outcome?: string
  institution?: string
  fromDate?: string
  toDate?: string
}

/**
 * User access management & system administration contract (Spec §14,
 * Phase 6A). Components depend on this interface only; a future backend
 * implementation slots in without redesigning a screen (Spec §18.3/§18.6).
 * All mutations are prototype-session only and role-gated through the §19
 * tiers (system administrator owns system administration; institution roles
 * are refused everything).
 */
export interface AdminService {
  // §14.1 / §14.2 users
  listUsers(query?: UserQuery): Promise<AdminUser[]>
  getUser(idOrStaffId: string): Promise<AdminUser | undefined>
  createUser(input: SaveAdminUserInput, actor: ActorContext): Promise<ProvisionUserResult>
  updateUser(id: string, patch: Partial<SaveAdminUserInput>, actor: ActorContext): Promise<AdminUser | undefined>
  setAccountStatus(id: string, status: AdminUser['accountStatus'], actor: ActorContext): Promise<AdminUser | undefined>
  resetPassword(id: string, actor: ActorContext): Promise<SimulatedDispatch | undefined>
  triggerAccessReview(id: string, actor: ActorContext): Promise<AccessReview | undefined>
  effectivePermissionsForUser(userId: string): Promise<DemoAction[]>
  effectivePermissionsForRole(role: DemoRole): Promise<DemoAction[]>
  computeConflicts(roles: DemoRole[], userType?: AdminUser['userType']): Promise<string[]>

  // §14.3 / §14.4 roles & permissions
  listRoles(): Promise<RoleRecord[]>
  listPermissionCatalog(): Promise<PermissionEntry[]>
  listPermissionOverrides(): Promise<PermissionOverride[]>
  setPermissionOverride(key: DemoAction, role: DemoRole, granted: boolean, actor: ActorContext): Promise<PermissionOverride[]>
  overrideConflicts(): Promise<string[]>

  // §14.5 teams & departments
  listTeams(): Promise<TeamRecord[]>
  listDepartments(): Promise<DepartmentRecord[]>
  saveTeam(id: string | null, input: SaveTeamInput, actor: ActorContext): Promise<TeamRecord>

  // §14.6 workflow configuration
  listWorkflows(): Promise<WorkflowDefinition[]>
  addWorkflowState(workflowId: string, label: string, kind: WorkflowState['kind'], actor: ActorContext): Promise<WorkflowDefinition | undefined>
  addWorkflowTransition(workflowId: string, transition: Omit<WorkflowTransition, 'id'>, actor: ActorContext): Promise<WorkflowDefinition | undefined>
  toggleWorkflowActive(workflowId: string, actor: ActorContext): Promise<WorkflowDefinition | undefined>

  // §14.7 / §14.8 jurisdictions & institution categories
  listJurisdictions(): Promise<JurisdictionConfig[]>
  saveJurisdiction(id: string, patch: Partial<JurisdictionConfig>, actor: ActorContext): Promise<JurisdictionConfig | undefined>
  listInstitutionCategories(): Promise<InstitutionCategoryConfig[]>
  saveInstitutionCategory(
    id: string | null,
    patch: Partial<Omit<InstitutionCategoryConfig, 'institutionCount'>> & { name: string },
    actor: ActorContext,
  ): Promise<InstitutionCategoryConfig>

  // §14.9 audit trail — restricted to `view-audit-trail` (administrator +
  // director); pass the actor to enforce the gate in the service layer.
  listAudit(query?: AuditQuery, actor?: ActorContext): Promise<AuditEvent[]>

  // §14.10 system settings
  getSettings(): Promise<SystemSettings>
  saveSettings(patch: Partial<SystemSettings>, actor: ActorContext): Promise<SystemSettings>
  toggleFeatureFlag(flagId: string, actor: ActorContext): Promise<SystemSettings>

  // §16 admin notification subscriptions
  listSubscriptions(): Promise<NotificationSubscription[]>
  setSubscription(
    category: NotificationCategory,
    patch: Partial<Pick<NotificationSubscription, 'subscribed' | 'channels' | 'quietHours'>>,
    actor: ActorContext,
  ): Promise<NotificationSubscription[]>

  // §14.11 My Profile preferences
  getProfilePrefs(userId: string): Promise<{ notifications: ProfileNotificationPreference[]; appearance: ProfileAppearance }>
  saveProfilePrefs(
    userId: string,
    prefs: { notifications: ProfileNotificationPreference[]; appearance: ProfileAppearance },
    actor: ActorContext,
  ): Promise<void>
}
