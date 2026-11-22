/**
 * User access management & system administration domain types (Spec §14,
 * Phase 6A). These describe the ADMINISTRATION surfaces built over the ONE
 * §19 demo story-world: the same 17 demo identities (`identity.fixture.ts`),
 * the same role/permission matrix (`config/roles.ts`) and the same supervisory
 * teams (`people.fixture.ts`). Nothing here introduces a parallel user or
 * role dataset — the admin screens visualise and (session-only) edit the
 * existing demo records.
 *
 * All admin mutations are prototype-session only (Spec §17.4) and reset via
 * the Command Centre "Refresh demo data" action. Simulated provisioning
 * emails / dispatches carry §17.4 honesty labels and never pretend real
 * communications happen.
 */
import type { DemoAction, DemoRole, DemoScope } from '@/types/auth'
import type { NotificationCategory } from '@/types/common'

// -- §14.1 / §14.2 User management -------------------------------------------

export type AdminUserType =
  | 'regulator-staff'
  | 'institution-portal'
  | 'external-specialist'
  | 'read-only-observer'

export type AdminAccountStatus = 'Active' | 'Suspended' | 'Pending' | 'Deactivated'

export type MfaStatus = 'Enabled' | 'Required' | 'Not enrolled'

export type DataClassification = 'Official' | 'Internal' | 'Confidential' | 'Restricted'

/** A session event in the mock login/session history (§14.2 tab 5). */
export interface AdminSessionEvent {
  id: string
  /** ISO 8601 */
  at: string
  device: string
  ip: string
  location: string
  outcome: 'Success' | 'Blocked' | 'MFA challenge'
}

/** An access-review record (§14.2 "Trigger simulated access review"). */
export interface AccessReview {
  id: string
  /** ISO 8601 date */
  reviewDate: string
  reviewerName: string
  outcome: 'Certified' | 'Changes requested' | 'Scheduled'
  note?: string
}

/**
 * The administration view of a demo identity. Seeded from the SAME 17
 * `DEMO_USERS` (no parallel dataset); newly provisioned demo users are
 * appended to the mutable repository for the prototype session only.
 */
export interface AdminUser {
  /** UUID-shaped id (matches the underlying DemoUser id where seeded). */
  id: string
  firstName: string
  lastName: string
  displayName: string
  /** Two-letter avatar initials. */
  initials: string
  staffId: string
  email: string
  phone: string
  jobTitle: string
  department: string
  supervisorName?: string
  userType: AdminUserType
  /** Assigned demo role(s) — the §19 matrix roles. Seeded users carry one. */
  roles: DemoRole[]
  /** Permission profile id (defaults to the primary role's profile). */
  permissionProfileId: string
  jurisdictionIds: string[]
  /** Institution / portfolio scope this user is authorised for. */
  institutionIds: string[]
  portfolioLabel?: string
  teamIds: string[]
  dataClassificationClearance: DataClassification
  accountStatus: AdminAccountStatus
  mfaStatus: MfaStatus
  authenticationMethod: string
  sessionPolicy: string
  /** ISO 8601 date */
  accountStartDate: string
  accountEndDate?: string
  /** ISO 8601 (mock) */
  lastLogin?: string
  /** ISO 8601 date */
  createdDate: string
  /** ISO 8601 date */
  accessReviewDate?: string
  /** Present only for institution portal users (mirrors DemoUser.portal). */
  portal?: {
    institutionId: string
    institutionCode: string
    institutionName: string
  }
  sessions: AdminSessionEvent[]
  accessReviews: AccessReview[]
  /** True for users provisioned during the prototype session (not seeded). */
  provisional?: boolean
  /** Segregation-of-duties / conflict warnings surfaced on the review step. */
  conflictWarnings: string[]
}

/** Input for the create/edit user wizard (§14.1). */
export interface SaveAdminUserInput {
  firstName: string
  lastName: string
  displayName: string
  staffId: string
  email: string
  phone: string
  jobTitle: string
  department: string
  supervisorName?: string
  userType: AdminUserType
  roles: DemoRole[]
  permissionProfileId: string
  jurisdictionIds: string[]
  institutionIds: string[]
  portfolioLabel?: string
  teamIds: string[]
  dataClassificationClearance: DataClassification
  mfaStatus: MfaStatus
  authenticationMethod: string
  sessionPolicy: string
  accountStartDate: string
  accountEndDate?: string
  accountStatus: AdminAccountStatus
}

// -- §14.3 Roles management ---------------------------------------------------

export type RoleCategory = 'System' | 'Regulator' | 'Institution'
export type RoleStatus = 'Active' | 'Deprecated' | 'Draft'
export type RoleKind = 'system' | 'custom'

export interface RoleVersionEvent {
  id: string
  version: string
  /** ISO 8601 */
  at: string
  actorName: string
  change: string
}

/**
 * A role template. Seeded from the 17 `DEMO_ROLE_ORDER` roles; the assigned
 * user count and permission count are DERIVED from the live demo identities
 * and `ROLE_PROFILES` so the screen can never drift from the §19 matrix.
 */
export interface RoleRecord {
  id: string
  /** The underlying DemoRole id (also the role code, upper-cased). */
  role: DemoRole
  name: string
  code: string
  category: RoleCategory
  kind: RoleKind
  status: RoleStatus
  description: string
  /** Permission keys granted (DemoAction ids) — from ROLE_PROFILES. */
  permissions: DemoAction[]
  dataScope: DemoScope
  canApprove: boolean
  canExport: boolean
  /** Separation-of-duties restrictions (ROLE_PROFILES.restrictedAreas). */
  sodRestrictions: string[]
  /** Derived: number of demo identities holding this role. */
  assignedUserCount: number
  version: string
  history: RoleVersionEvent[]
}

// -- §14.4 Permissions management --------------------------------------------

/** A permission entry in the module-grouped catalogue. */
export interface PermissionEntry {
  /** UUID-shaped id */
  id: string
  /** The DemoAction key this permission visualises. */
  key: DemoAction
  label: string
  /** Module group id (e.g. 'institutions', 'examinations'). */
  module: string
  moduleName: string
  /** The canonical permission action verb (View/Create/Edit/…). */
  action: PermissionVerb
  description: string
}

export type PermissionVerb =
  | 'View'
  | 'Create'
  | 'Edit'
  | 'Delete'
  | 'Submit'
  | 'Review'
  | 'Approve'
  | 'Issue'
  | 'Export'
  | 'Assign'
  | 'Close'
  | 'Configure'
  | 'Manage'

/** A session-only override of which roles hold a permission key. */
export interface PermissionOverride {
  key: DemoAction
  /** Role ids granted this permission in the session (added). */
  grantedRoles: DemoRole[]
  /** Role ids revoked this permission in the session (removed). */
  revokedRoles: DemoRole[]
}

// -- §14.5 Teams & departments ----------------------------------------------

export interface DepartmentRecord {
  id: string
  name: string
  headName: string
  teamIds: string[]
  description: string
}

/**
 * A supervisory team. Seeded from the existing `SUPERVISORY_TEAMS`; portfolios
 * and active-examination counts are DERIVED from the shared institution and
 * examination fixtures so the team screen tells the same story.
 */
export interface TeamRecord {
  id: string
  name: string
  department: string
  leadName: string
  memberNames: string[]
  specialistCapabilities: string[]
  /** Institution ids in this team's portfolio (derived + session-editable). */
  institutionIds: string[]
  /** Derived: count of in-flight examinations for portfolio institutions. */
  activeExaminationCount: number
  /** Derived: open work items across members (workload indicator). */
  workloadScore: number
  /** True for teams created during the prototype session. */
  provisional?: boolean
}

export interface SaveTeamInput {
  name: string
  department: string
  leadName: string
  memberNames: string[]
  specialistCapabilities: string[]
  institutionIds: string[]
}

// -- §14.6 Workflow configuration -------------------------------------------

export type WorkflowStateKind = 'start' | 'task' | 'approval' | 'end'

export interface WorkflowState {
  id: string
  label: string
  kind: WorkflowStateKind
  /** Role/permission required to action the transition out of this state. */
  requiredAction?: DemoAction
  slaHours?: number
}

export interface WorkflowTransition {
  id: string
  from: string
  to: string
  label: string
  requiredAction?: DemoAction
  /** Approval level (1 = first approver, 2 = second, …). */
  approvalLevel?: number
  notificationEvent?: NotificationCategory
}

export interface WorkflowDefinition {
  id: string
  name: string
  module: string
  trigger: string
  states: WorkflowState[]
  transitions: WorkflowTransition[]
  escalationRule: string
  slaHours: number
  notificationEvent: NotificationCategory
  active: boolean
  version: string
  /** True when edited during the prototype session. */
  modified?: boolean
}

// -- §14.7 Jurisdiction configuration ---------------------------------------

export interface JurisdictionConfig {
  id: string
  code: string
  country: string
  regulator: string
  currency: string
  timezone: string
  institutionCategoryNames: string[]
  applicableFrameworks: string[]
  ratingMethodology: string
  returnDefinitions: string[]
  dateFormat: string
  numberFormat: string
  dataResidency: string
  status: 'Active' | 'Suspended' | 'Configuring'
}

// -- §14.8 Institution categories -------------------------------------------

export interface InstitutionCategoryConfig {
  id: string
  name: string
  code: string
  description: string
  /** Derived: number of demo institutions in this category. */
  institutionCount: number
  status: 'Active' | 'Retired'
  /** True for categories added during the prototype session. */
  provisional?: boolean
}

// -- §14.9 Audit trail ------------------------------------------------------

export type AuditOutcome = 'Success' | 'Failure' | 'Denied' | 'Simulated'

export interface AuditChange {
  field: string
  before: string
  after: string
}

/**
 * An illustrative prototype audit event (§14.9). Seeded events tie plausibly
 * to the existing story-world (decisions on ENF-2026-001, RPT-2026-014,
 * CAP-2026-003 closure, user provisioning). Admin mutations performed during
 * the session append further events to the mutable audit repository. The
 * prototype audit trail is illustrative — production audit events must be
 * generated and protected by backend services (§14.9).
 */
export interface AuditEvent {
  id: string
  /** Stable event reference, e.g. AUD-2026-0001. */
  reference: string
  /** ISO 8601 */
  timestamp: string
  actorName: string
  actorRole: string
  action: string
  module: string
  recordRef: string
  /** Optional live route to the related record. */
  recordLink?: string
  institutionName?: string
  ip: string
  device: string
  outcome: AuditOutcome
  /** Event correlation id (groups related events). */
  correlationId: string
  changes?: AuditChange[]
  detail?: string
  /** True for events generated by a session admin action (not seeded). */
  fromSession?: boolean
}

// -- §14.10 System settings -------------------------------------------------

export interface FeatureFlag {
  id: string
  key: string
  label: string
  description: string
  enabled: boolean
}

export interface EmailTemplate {
  id: string
  key: string
  subject: string
  body: string
  /** Honesty label — provisioning emails are simulated (§17.4). */
  simulated: true
}

/** The full mutable system-settings surface (§14.10). */
export interface SystemSettings {
  general: {
    organisationName: string
    defaultLandingRoute: string
    prototypeBanner: boolean
    sessionTimeoutMinutes: number
  }
  brand: {
    productName: string
    subtitle: string
    /** Design-system lock — arbitrary theme drift is not permitted (§14.10). */
    themeLocked: true
    accentPreset: 'Navy & Gold (design system)'
  }
  dateTime: {
    dateFormat: string
    timezone: string
    weekStart: 'Monday' | 'Sunday'
  }
  numberCurrency: {
    currency: string
    decimalPlaces: number
    thousandsSeparator: string
  }
  uploads: {
    maxFileMb: number
    allowedExtensions: string
  }
  retention: {
    auditRetentionYears: number
    sessionLogRetentionDays: number
  }
  integrations: {
    coreBankingFeed: 'Disconnected (demo)'
    externalDataProvider: 'Disconnected (demo)'
  }
  featureFlags: FeatureFlag[]
  emailTemplates: EmailTemplate[]
}

// -- §16 / admin notification-settings --------------------------------------

export type NotificationChannel = 'in-app' | 'email (simulated)' | 'sms (simulated)'

/** Which §16 categories demo-subscribe (session-only, labelled). */
export interface NotificationSubscription {
  category: NotificationCategory
  label: string
  subscribed: boolean
  channels: NotificationChannel[]
  /** Quiet-hours suppression (demo). */
  quietHours: boolean
}

/** A user's personal notification preferences (§14.11 / §16). */
export interface ProfileNotificationPreference {
  category: NotificationCategory
  email: boolean
  inApp: boolean
}

/** My Profile appearance preferences (§14.11). */
export interface ProfileAppearance {
  density: 'Comfortable' | 'Compact'
  reduceMotion: boolean
  highContrast: boolean
}
