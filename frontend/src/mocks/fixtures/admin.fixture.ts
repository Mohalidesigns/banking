/**
 * Administration fixtures (Spec §14, Phase 6A). Everything here is DERIVED
 * from, or seeded over, the ONE §19 demo story-world: the 17 demo identities
 * (`identity.fixture.ts`), the role/permission matrix (`config/roles.ts`),
 * the supervisory teams and staff (`people.fixture.ts`), the institutions and
 * examinations (`institutions.fixture.ts`, `supervision.fixture.ts`). No
 * parallel user, role or team dataset is introduced (Spec §17.5).
 *
 * Fixtures are consumed ONLY by the admin repository / mock service — never
 * by components (Spec §18.3). Audit events are illustrative (§14.9) and tie
 * plausibly to existing story anchors (ENF-2026-001, RPT-2026-014,
 * CAP-2026-003 closure, user provisioning).
 */
import { demoUuid, iso, isoDateTime } from '@/mocks/fixtures/demoIds'
import { DEMO_USERS, JURISDICTIONS } from '@/mocks/fixtures/identity.fixture'
import { INSTITUTIONS, INST_IDS } from '@/mocks/fixtures/institutions.fixture'
import { STAFF, SUPERVISORY_TEAMS, staffByName } from '@/mocks/fixtures/people.fixture'
import { EXAMINATIONS } from '@/mocks/fixtures/supervision.fixture'
import { ROLE_PROFILES } from '@/config/roles'
import {
  DEMO_ROLE_LABELS,
  DEMO_ROLE_ORDER,
  isInstitutionRole,
  type DemoAction,
  type DemoRole,
} from '@/types/auth'
import type { NotificationCategory } from '@/types/common'
import { INSTITUTION_CATEGORIES, type InstitutionCategory } from '@/types/institution'
import type {
  AccessReview,
  AdminAccountStatus,
  AdminSessionEvent,
  AdminUser,
  AdminUserType,
  AuditEvent,
  DataClassification,
  DepartmentRecord,
  EmailTemplate,
  FeatureFlag,
  InstitutionCategoryConfig,
  JurisdictionConfig,
  MfaStatus,
  NotificationChannel,
  NotificationSubscription,
  PermissionEntry,
  PermissionVerb,
  RoleCategory,
  RoleRecord,
  SystemSettings,
  TeamRecord,
  WorkflowDefinition,
} from '@/types/admin'

const NS = 14 // admin namespace for demoUuid

// -- §14.4 Permission catalogue (module-grouped) -----------------------------

const MODULE_NAMES: Record<string, string> = {
  general: 'General',
  institutions: 'Institution Registry',
  work: 'My Work / Work Queue',
  examinations: 'Examinations',
  library: 'Examination Library',
  evidence: 'Evidence',
  findings: 'Findings',
  remediation: 'Remediation',
  risk: 'Risk Assessment',
  plans: 'Supervisory Plans',
  returns: 'Regulatory Returns',
  surveillance: 'Surveillance & Early Warnings',
  prudential: 'Prudential Supervision',
  regulatory: 'Regulatory Administration',
  specialist: 'Specialist Domains',
  enforcement: 'Enforcement',
  intelligence: 'Intelligence & Reporting',
  admin: 'User Access & Administration',
  system: 'System',
}

/** [action key, module id, verb, label] — the §14.4 permission catalogue. */
const PERM_DEFS: Array<[DemoAction, string, PermissionVerb, string]> = [
  ['view', 'general', 'View', 'View permitted records'],
  ['export', 'general', 'Export', 'Export registers and profiles (prototype CSV)'],
  ['approve', 'general', 'Approve', 'Generic delegated approval'],
  ['create-institution', 'institutions', 'Create', 'Register a new institution'],
  ['edit-institution', 'institutions', 'Edit', 'Edit institution records'],
  ['import-institutions', 'institutions', 'Create', 'Bulk import institutions (simulated)'],
  ['assign-team', 'institutions', 'Assign', 'Assign institution to a supervisory team'],
  ['manage-work-queue', 'work', 'Manage', 'Manage own work queue items'],
  ['reassign-work', 'work', 'Assign', 'Reassign work to another officer'],
  ['add-note', 'work', 'Edit', 'Add a note to a record'],
  ['create-examination', 'examinations', 'Create', 'Create an examination'],
  ['record-fieldwork', 'examinations', 'Edit', 'Record fieldwork procedures'],
  ['review-procedures', 'examinations', 'Review', 'Review fieldwork procedures'],
  ['approve-results', 'examinations', 'Approve', 'Approve examination results'],
  ['request-information', 'examinations', 'Submit', 'Request information from an institution'],
  ['manage-library', 'library', 'Manage', 'Maintain the examination library'],
  ['upload-evidence', 'evidence', 'Create', 'Upload evidence (simulated)'],
  ['review-evidence', 'evidence', 'Review', 'Review submitted evidence'],
  ['raise-finding', 'findings', 'Create', 'Raise a draft finding'],
  ['review-finding', 'findings', 'Review', 'Review a finding'],
  ['approve-finding', 'findings', 'Approve', 'Approve / confirm a finding'],
  ['respond-finding', 'findings', 'Submit', 'Submit a management response (institution)'],
  ['manage-remediation', 'remediation', 'Manage', 'Manage remediation / corrective actions'],
  ['validate-remediation', 'remediation', 'Review', 'Validate remediation evidence'],
  ['close-remediation', 'remediation', 'Close', 'Approve remediation closure'],
  ['submit-assessment', 'risk', 'Submit', 'Submit a risk assessment'],
  ['approve-assessment', 'risk', 'Approve', 'Approve a risk assessment'],
  ['manage-plans', 'plans', 'Manage', 'Manage supervisory plans'],
  ['approve-plans', 'plans', 'Approve', 'Approve supervisory plans'],
  ['review-submission', 'returns', 'Review', 'Review a regulatory return'],
  ['approve-submission', 'returns', 'Approve', 'Accept / reject a regulatory return'],
  ['manage-return-templates', 'returns', 'Configure', 'Maintain return templates'],
  ['create-analyst-review', 'surveillance', 'Create', 'Create an off-site analyst review'],
  ['manage-alerts', 'surveillance', 'Manage', 'Manage early-warning alerts'],
  ['review-prudential', 'prudential', 'Review', 'Review prudential submissions'],
  ['approve-prudential', 'prudential', 'Approve', 'Approve prudential submissions'],
  ['run-stress-test', 'prudential', 'Submit', 'Run a stress test scenario'],
  ['manage-indicator-thresholds', 'prudential', 'Configure', 'Maintain indicator thresholds'],
  ['manage-frameworks', 'regulatory', 'Manage', 'Maintain regulatory frameworks'],
  ['manage-obligations', 'regulatory', 'Manage', 'Maintain the obligation register'],
  ['manage-correspondence', 'regulatory', 'Create', 'Draft correspondence'],
  ['approve-correspondence', 'regulatory', 'Approve', 'Approve / send correspondence (simulated)'],
  ['manage-specialist-assessments', 'specialist', 'Manage', 'Manage specialist assessments'],
  ['record-specialist-checklist', 'specialist', 'Edit', 'Record specialist checklist conclusions'],
  ['approve-specialist-report', 'specialist', 'Approve', 'Issue a specialist report (demo)'],
  ['manage-enforcement', 'enforcement', 'Create', 'Open / draft enforcement cases'],
  ['review-enforcement', 'enforcement', 'Review', 'Legal review of enforcement'],
  ['approve-enforcement', 'enforcement', 'Approve', 'Authorised enforcement approval'],
  ['respond-enforcement', 'enforcement', 'Submit', 'Institution response to enforcement'],
  ['manage-reports', 'intelligence', 'Create', 'Draft supervisory / intelligence reports'],
  ['review-reports', 'intelligence', 'Review', 'Review routed reports'],
  ['approve-reports', 'intelligence', 'Approve', 'Approve reports and run the simulated export'],
  ['use-ai-assistant', 'intelligence', 'View', 'Use the scripted AI assistant (demo)'],
  ['manage-users', 'admin', 'Manage', 'Provision / edit demo user accounts'],
  ['manage-roles', 'admin', 'Configure', 'Maintain role templates'],
  ['manage-permissions', 'admin', 'Configure', 'Edit the permission matrix (session-only)'],
  ['manage-teams', 'admin', 'Manage', 'Maintain supervisory teams and departments'],
  ['configure-workflows', 'admin', 'Configure', 'Configure workflow definitions'],
  ['configure-jurisdictions', 'admin', 'Configure', 'Configure jurisdictions'],
  ['configure-institution-categories', 'admin', 'Configure', 'Configure institution categories'],
  ['manage-notification-settings', 'admin', 'Configure', 'Configure notification subscriptions'],
  ['view-audit-trail', 'admin', 'View', 'View the illustrative audit trail'],
  ['manage-system-settings', 'system', 'Configure', 'Edit system settings'],
  ['manage-own-profile', 'admin', 'Edit', 'Edit own profile and preferences'],
  ['reset-demo-data', 'system', 'Manage', 'Reset the prototype demo dataset'],
]

export const PERMISSION_CATALOG: PermissionEntry[] = PERM_DEFS.map(([key, module, action, label], i) => ({
  id: demoUuid(NS, 100 + i),
  key,
  label,
  module,
  moduleName: MODULE_NAMES[module],
  action,
  description: label,
})) as PermissionEntry[]

/** Module groups in display order for the §14.4 matrix. */
export const PERMISSION_MODULES: Array<{ id: string; name: string }> = Object.entries(MODULE_NAMES).map(
  ([id, name]) => ({ id, name }),
)

// -- §14.3 Role records (derived from the §19 matrix) ------------------------

const ROLE_DESCRIPTIONS: Record<DemoRole, string> = {
  'system-administrator': 'Owns user access management and system administration. No supervisory approval authority.',
  'director-of-supervision': 'Head of supervision with full delegated authority across all modules and the audit trail.',
  'deputy-director': 'Deputises for the Director across supervisory modules; no system-settings access.',
  'assistant-director': 'Department-level approval authority including authorised enforcement approval.',
  'supervisory-team-lead': 'Leads a supervisory team; approves results, findings and remediation closure for the portfolio.',
  'principal-examiner': 'Senior examiner; reviews and manages fieldwork but never approves (review tier).',
  examiner: 'Executes assigned examination procedures, captures evidence and drafts findings.',
  'prudential-analyst': 'Off-site prudential analysis, surveillance reviews and stress-test runs; never approves.',
  'risk-analyst': 'Risk-based supervision analysis and early-warning triage; never approves.',
  'cybersecurity-specialist': 'IT & cybersecurity specialist assessments and checklist conclusions.',
  'aml-specialist': 'AML/CFT/CPF specialist assessments and checklist conclusions.',
  'legal-enforcement-officer': 'Drafts and legally reviews enforcement; never holds authorised approval.',
  'report-reviewer': 'Reviews routed supervisory reports and requests changes; never approves them.',
  'read-only-supervisor': 'Observer persona with read-only access across supervisory modules.',
  'institution-administrator': 'Institution portal administrator; responds to findings and enforcement for the organisation.',
  'institution-submitter': 'Institution portal submitter; files returns and remediation evidence.',
  'institution-viewer': 'Institution portal read-only viewer.',
}

const roleCategory = (role: DemoRole): RoleCategory => {
  if (role === 'system-administrator') return 'System'
  if (isInstitutionRole(role)) return 'Institution'
  return 'Regulator'
}

export const ROLE_RECORDS: RoleRecord[] = DEMO_ROLE_ORDER.map((role, i) => {
  const profile = ROLE_PROFILES[role]
  const assignedUserCount = DEMO_USERS.filter((u) => u.role === role).length
  return {
    id: demoUuid(NS, 200 + i),
    role,
    name: DEMO_ROLE_LABELS[role],
    code: role.replace(/-/g, '.').toUpperCase(),
    category: roleCategory(role),
    kind: 'system' as const,
    status: 'Active' as const,
    description: ROLE_DESCRIPTIONS[role],
    permissions: [...profile.allowedActions],
    dataScope: profile.scope,
    canApprove: profile.canApprove,
    canExport: profile.canExport,
    sodRestrictions: [...profile.restrictedAreas],
    assignedUserCount,
    version: '1.0',
    history: [
      {
        id: demoUuid(NS, 260 + i),
        version: '1.0',
        at: iso(2026, 1, 15),
        actorName: 'Samuel Tunde',
        change: 'Initial role template published with the §19 permission matrix.',
      },
    ],
  }
})

// -- §14.5 Teams & departments ----------------------------------------------

export const DEPARTMENTS: DepartmentRecord[] = [
  { id: demoUuid(NS, 1), name: 'Banking Supervision Department', headName: 'Tunde Bakare', teamIds: [SUPERVISORY_TEAMS[0].id, SUPERVISORY_TEAMS[1].id], description: 'Prudential and conduct supervision of deposit-money and merchant banks.' },
  { id: demoUuid(NS, 2), name: 'Specialised & Inclusive Finance Supervision', headName: 'Lerato Mokoena', teamIds: [SUPERVISORY_TEAMS[2].id], description: 'Supervision of non-interest, payment-service, microfinance and savings institutions.' },
  { id: demoUuid(NS, 3), name: 'Off-Site Surveillance & Prudential Analysis', headName: 'Fatima Bello', teamIds: [], description: 'Off-site monitoring, early-warning triage and prudential analysis.' },
  { id: demoUuid(NS, 4), name: 'Legal & Enforcement', headName: 'Zainab Lawal', teamIds: [], description: 'Enforcement case preparation, directives, sanctions and legal review.' },
  { id: demoUuid(NS, 5), name: 'Information Technology & Systems', headName: 'Samuel Tunde', teamIds: [], description: 'User access management, system administration and platform configuration.' },
]

const SPECIALIST_CAPABILITIES: Record<string, string[]> = {
  [SUPERVISORY_TEAMS[0].id]: ['Comprehensive examinations', 'Capital adequacy', 'Asset quality'],
  [SUPERVISORY_TEAMS[1].id]: ['Prudential analysis', 'Cyber resilience', 'Market & treasury risk'],
  [SUPERVISORY_TEAMS[2].id]: ['AML/CFT', 'Non-interest banking', 'Payment systems', 'Consumer protection'],
}

const institutionsForTeam = (teamId: string): string[] =>
  INSTITUTIONS.filter((inst) => inst.supervisory.teamId === teamId).map((inst) => inst.id)

const activeExamsFor = (institutionIds: string[]): number => {
  const set = new Set(institutionIds)
  return EXAMINATIONS.filter(
    (e) => set.has(e.institutionId) && ['Planned', 'In Progress', 'Fieldwork', 'Reporting'].includes(e.status),
  ).length
}

export const TEAM_RECORDS: TeamRecord[] = SUPERVISORY_TEAMS.map((t, i) => {
  const institutionIds = institutionsForTeam(t.id)
  return {
    id: t.id,
    name: t.name,
    department: t.department,
    leadName: t.leadName,
    memberNames: [...t.memberNames],
    specialistCapabilities: SPECIALIST_CAPABILITIES[t.id] ?? [],
    institutionIds,
    activeExaminationCount: activeExamsFor(institutionIds),
    workloadScore: 40 + i * 15 + institutionIds.length * 4,
  }
})

// -- §14.1 / §14.2 Admin users (built from the 17 demo identities) ----------

const DEPARTMENT_BY_ROLE: Record<DemoRole, string> = {
  'system-administrator': 'Information Technology & Systems',
  'director-of-supervision': 'Banking Supervision Department',
  'deputy-director': 'Banking Supervision Department',
  'assistant-director': 'Specialised & Inclusive Finance Supervision',
  'supervisory-team-lead': 'Banking Supervision Department',
  'principal-examiner': 'Banking Supervision Department',
  examiner: 'Banking Supervision Department',
  'prudential-analyst': 'Off-Site Surveillance & Prudential Analysis',
  'risk-analyst': 'Off-Site Surveillance & Prudential Analysis',
  'cybersecurity-specialist': 'Specialised & Inclusive Finance Supervision',
  'aml-specialist': 'Specialised & Inclusive Finance Supervision',
  'legal-enforcement-officer': 'Legal & Enforcement',
  'report-reviewer': 'Banking Supervision Department',
  'read-only-supervisor': 'Banking Supervision Department',
  'institution-administrator': 'Institution (portal)',
  'institution-submitter': 'Institution (portal)',
  'institution-viewer': 'Institution (portal)',
}

const SUPERVISOR_BY_ROLE: Partial<Record<DemoRole, string>> = {
  examiner: 'Daniel Adeyemi',
  'principal-examiner': 'Amara Osei',
  'supervisory-team-lead': 'Amara Osei',
  'prudential-analyst': 'Fatima Bello',
  'risk-analyst': 'Aisha Yusuf',
  'cybersecurity-specialist': 'Lerato Mokoena',
  'aml-specialist': 'Hauwa Sadiq',
  'legal-enforcement-officer': 'Zainab Lawal',
  'report-reviewer': 'Samuel Ike',
  'read-only-supervisor': 'Amara Osei',
  'assistant-director': 'Tunde Bakare',
  'deputy-director': 'Amara Osei',
}

const clearanceFor = (role: DemoRole): DataClassification => {
  if (role === 'system-administrator' || role === 'director-of-supervision' || role === 'deputy-director')
    return 'Restricted'
  if (['assistant-director', 'legal-enforcement-officer', 'supervisory-team-lead'].includes(role))
    return 'Confidential'
  if (role === 'institution-viewer' || role === 'read-only-supervisor') return 'Official'
  return 'Internal'
}

const userTypeFor = (role: DemoRole): AdminUserType => {
  if (isInstitutionRole(role)) return 'institution-portal'
  if (role === 'read-only-supervisor') return 'read-only-observer'
  return 'regulator-staff'
}

const sessionsFor = (seed: number): AdminSessionEvent[] => [
  { id: demoUuid(NS, 300 + seed * 3), at: isoDateTime(-(seed % 5) - 1, 8, 15), device: 'Chrome · Windows 11', ip: `10.20.${seed}.${30 + seed}`, location: 'Port Meridian, MBA', outcome: 'Success' },
  { id: demoUuid(NS, 301 + seed * 3), at: isoDateTime(-(seed % 9) - 6, 13, 40), device: 'Edge · Windows 11', ip: `10.20.${seed}.${60 + seed}`, location: 'Port Meridian, MBA', outcome: 'MFA challenge' },
  { id: demoUuid(NS, 302 + seed * 3), at: isoDateTime(-(seed % 7) - 14, 22, 5), device: 'Unknown · Linux', ip: `203.0.${100 + seed}.7`, location: 'Unrecognised', outcome: 'Blocked' },
]

const accessReviewFor = (seed: number, role: DemoRole): AccessReview[] => [
  {
    id: demoUuid(NS, 400 + seed),
    reviewDate: iso(2026, 9, 1 + (seed % 20)),
    reviewerName: isInstitutionRole(role) ? 'Grace Mbeki' : 'Samuel Tunde',
    outcome: 'Certified',
    note: 'Quarterly access recertification completed (demo). No changes required.',
  },
]

const mfaFor = (i: number, role: DemoRole): MfaStatus => {
  if (role === 'institution-viewer') return 'Not enrolled'
  if (role === 'system-administrator' || role === 'director-of-supervision') return 'Enabled'
  return i % 3 === 0 ? 'Required' : 'Enabled'
}

function buildAdminUser(index: number): AdminUser {
  const u = DEMO_USERS[index]
  const staff = STAFF.find((s) => s.email === u.email) ?? staffByName(u.fullName)
  const [firstName, ...rest] = u.fullName.split(' ')
  const lastName = rest.join(' ') || '—'
  const role = u.role
  const institution = isInstitutionRole(role)
  const teamIds = staff?.teamId ? [staff.teamId] : []
  const institutionIds = institution
    ? u.portal
      ? [u.portal.institutionId]
      : []
    : teamIds.length > 0
      ? institutionsForTeam(teamIds[0])
      : []
  const portfolioLabel = institution
    ? u.portal?.institutionName
    : institutionIds.length > 0
      ? `${institutionIds.length}-institution portfolio`
      : role === 'director-of-supervision' || role === 'system-administrator' || role === 'deputy-director'
        ? 'Authority-wide'
        : 'Unassigned'
  const status: AdminAccountStatus = 'Active'
  return {
    id: u.id,
    firstName,
    lastName,
    displayName: u.fullName,
    initials: u.initials,
    staffId: institution
      ? `${u.portal?.institutionCode ?? 'INST'}-U${String(index + 1).padStart(3, '0')}`
      : `MBA-${String(index + 1).padStart(4, '0')}`,
    email: u.email,
    phone: `+000 803 ${100 + index} ${String(1000 + index * 7).slice(0, 4)}`,
    jobTitle: u.jobTitle,
    department: institution ? (u.portal?.institutionName ?? 'Institution (portal)') : DEPARTMENT_BY_ROLE[role],
    supervisorName: institution ? undefined : SUPERVISOR_BY_ROLE[role],
    userType: userTypeFor(role),
    roles: [role],
    permissionProfileId: role,
    jurisdictionIds: [...u.jurisdictionIds],
    institutionIds,
    portfolioLabel,
    teamIds,
    dataClassificationClearance: clearanceFor(role),
    accountStatus: status,
    mfaStatus: mfaFor(index, role),
    authenticationMethod: role === 'system-administrator' ? 'SSO + hardware key (demo)' : 'Password + MFA (demo)',
    sessionPolicy: clearanceFor(role) === 'Restricted' ? 'Privileged (4h idle timeout)' : 'Standard (12h idle timeout)',
    accountStartDate: iso(2023 + (index % 3), 1 + (index % 12), 1 + (index % 27)),
    accountEndDate: undefined,
    lastLogin: isoDateTime(-(index % 6) - 1, 7 + (index % 10), (index * 13) % 60),
    createdDate: iso(2023 + (index % 3), 1 + (index % 12), 1 + (index % 27)),
    accessReviewDate: iso(2026, 12, 1 + (index % 20)),
    portal: u.portal,
    sessions: sessionsFor(index),
    accessReviews: accessReviewFor(index, role),
    provisional: false,
    conflictWarnings: [],
  }
}

export const ADMIN_USERS: AdminUser[] = DEMO_USERS.map((_, i) => buildAdminUser(i))

// -- §14.6 Workflow configuration (prebuilt) --------------------------------

const wf = (
  n: number,
  name: string,
  module: string,
  trigger: string,
  states: Array<[string, WorkflowDefinition['states'][number]['kind'], DemoAction?]>,
  transitions: Array<[number, number, string, DemoAction?, number?, NotificationCategory?]>,
  escalation: string,
  sla: number,
  notif: NotificationCategory,
): WorkflowDefinition => {
  const builtStates = states.map((s, i) => ({
    id: `${name.slice(0, 3).toUpperCase()}-S${i + 1}`,
    label: s[0],
    kind: s[1],
    requiredAction: s[2],
    slaHours: i === 0 ? undefined : sla,
  }))
  const builtTransitions = transitions.map((t, i) => ({
    id: `${name.slice(0, 3).toUpperCase()}-T${i + 1}`,
    from: builtStates[t[0]].id,
    to: builtStates[t[1]].id,
    label: t[2],
    requiredAction: t[3],
    approvalLevel: t[4],
    notificationEvent: t[5],
  }))
  return {
    id: demoUuid(NS, 500 + n),
    name,
    module,
    trigger,
    states: builtStates,
    transitions: builtTransitions,
    escalationRule: escalation,
    slaHours: sla,
    notificationEvent: notif,
    active: true,
    version: '1.0',
  }
}

export const WORKFLOWS: WorkflowDefinition[] = [
  wf(1, 'Examination approval', 'Examinations', 'Examination report submitted for approval',
    [['Draft', 'start'], ['Team Lead Review', 'approval', 'review-procedures'], ['Director Approval', 'approval', 'approve-results'], ['Approved', 'end']],
    [[0, 1, 'Submit for review', undefined, undefined, 'review-required'], [1, 2, 'Endorse', 'review-procedures', 1, 'approval-required'], [2, 3, 'Approve', 'approve-results', 2, 'task-assigned'], [1, 0, 'Return for changes', 'review-procedures']],
    'Escalate to Deputy Director if unapproved within SLA.', 72, 'approval-required'),
  wf(2, 'Finding review', 'Findings', 'Draft finding raised during fieldwork',
    [['Draft', 'start'], ['Under Review', 'approval', 'review-finding'], ['Confirmed', 'approval', 'approve-finding'], ['Closed', 'end']],
    [[0, 1, 'Submit for review', 'raise-finding', undefined, 'review-required'], [1, 2, 'Confirm', 'approve-finding', 1, 'task-assigned'], [2, 3, 'Close after remediation', 'close-remediation'], [1, 0, 'Request changes', 'review-finding']],
    'Escalate to Team Lead if unreviewed within SLA.', 48, 'review-required'),
  wf(3, 'Supervisory report approval', 'Intelligence & Reporting', 'Report routed for review',
    [['Draft', 'start'], ['In Review', 'approval', 'review-reports'], ['Approved', 'approval', 'approve-reports'], ['Generated (demo)', 'end']],
    [[0, 1, 'Route for review', 'manage-reports', undefined, 'review-required'], [1, 2, 'Approve', 'approve-reports', 1, 'approval-required'], [2, 3, 'Generate (simulated export)', 'approve-reports', 2, 'system'], [1, 0, 'Request changes', 'review-reports']],
    'Review tier may request changes but never approves (§19).', 96, 'review-required'),
  wf(4, 'Regulatory return review', 'Regulatory Returns', 'Institution files a regulatory return',
    [['Submitted', 'start'], ['Under Review', 'approval', 'review-submission'], ['Accepted', 'end'], ['Rejected', 'end']],
    [[0, 1, 'Begin review', 'review-submission', undefined, 'review-required'], [1, 2, 'Accept', 'approve-submission', 1, 'task-assigned'], [1, 3, 'Reject', 'approve-submission', 1, 'return-deadline']],
    'Escalate to Prudential Lead if unreviewed within SLA.', 24, 'return-deadline'),
  wf(5, 'Enforcement approval', 'Enforcement', 'Enforcement case proposed',
    [['Proposed', 'start'], ['Legal Review', 'approval', 'review-enforcement'], ['Authorised', 'approval', 'approve-enforcement'], ['Issued', 'end']],
    [[0, 1, 'Send to legal review', 'manage-enforcement', undefined, 'review-required'], [1, 2, 'Clear legal review', 'review-enforcement', 1, 'approval-required'], [2, 3, 'Authorise & issue', 'approve-enforcement', 2, 'system'], [1, 0, 'Return to officer', 'review-enforcement']],
    'A proposal is never an authorised decision until assistant-director+ approval (§12.2).', 120, 'approval-required'),
  wf(6, 'Corrective action closure', 'Remediation', 'Institution evidences remediation',
    [['Open', 'start'], ['Validated', 'approval', 'validate-remediation'], ['Closed', 'end']],
    [[0, 1, 'Validate evidence', 'validate-remediation', undefined, 'review-required'], [1, 2, 'Approve closure', 'close-remediation', 1, 'corrective-action-overdue'], [1, 0, 'Request more evidence', 'validate-remediation']],
    'Institution roles can never close (§7.8 hard rule).', 168, 'corrective-action-overdue'),
  wf(7, 'User access request', 'User Access & Administration', 'Access requested for a demo user',
    [['Requested', 'start'], ['Admin Review', 'approval', 'manage-users'], ['Provisioned (demo)', 'end']],
    [[0, 1, 'Submit request', undefined, undefined, 'task-assigned'], [1, 2, 'Provision access (simulated)', 'manage-users', 1, 'system'], [1, 0, 'Reject request', 'manage-users']],
    'Provisioning email is simulated — never a real communication (§17.4).', 8, 'system'),
]

// -- §14.7 Jurisdiction configuration ---------------------------------------

export const JURISDICTION_CONFIGS: JurisdictionConfig[] = [
  {
    id: JURISDICTIONS[0].id, code: 'MBA', country: 'Meridia (fictional)', regulator: 'Meridia Banking Authority',
    currency: 'MRD', timezone: 'Africa/Port_Meridia (UTC+1)',
    institutionCategoryNames: ['Commercial Bank', 'Merchant Bank', 'Savings & Loans Bank', 'Regional Bank'],
    applicableFrameworks: ['MBA/CAP/2024 Capital Adequacy', 'MBA/AML/2023 AML-CFT', 'MBA/CYB/2025 Cyber Resilience', 'MBA/LIQ/2024 Liquidity'],
    ratingMethodology: 'CAMELS-style composite (1 strong – 5 weak)',
    returnDefinitions: ['MPR-04 Liquidity', 'MPR-09 Capital Adequacy', 'QAR-02 Asset Quality', 'QAR-05 Large Exposures'],
    dateFormat: 'DD MMM YYYY', numberFormat: '1,234.56', dataResidency: 'In-country (Meridia) — demo setting', status: 'Active',
  },
  {
    id: JURISDICTIONS[1].id, code: 'NSPA', country: 'Northstar (fictional)', regulator: 'Northstar Prudential Authority',
    currency: 'NSD', timezone: 'Africa/Northstar (UTC+1)',
    institutionCategoryNames: ['Merchant Bank', 'Custody & Trust Bank'],
    applicableFrameworks: ['NSPA/PRU/2025 Prudential', 'NSPA/OPS/2024 Operational Risk'],
    ratingMethodology: 'Risk-based supervisory rating (RBSR)',
    returnDefinitions: ['PRU-01 Capital', 'PRU-03 Leverage'],
    dateFormat: 'DD/MM/YYYY', numberFormat: '1 234,56', dataResidency: 'Regional (shared) — demo setting', status: 'Active',
  },
  {
    id: JURISDICTIONS[2].id, code: 'UFC', country: 'Unity (fictional)', regulator: 'Unity Financial Commission',
    currency: 'UNB', timezone: 'Africa/Unity (UTC+0)',
    institutionCategoryNames: ['Non-Interest Bank', 'Microfinance Bank', 'Payment Service Bank'],
    applicableFrameworks: ['UFC/NIB/2023 Non-Interest Banking', 'UFC/PSB/2026 Payment Service Banks'],
    ratingMethodology: 'Shariah-compliance + prudential composite',
    returnDefinitions: ['NIB-02 Investment Account', 'PSB-01 Payment Float'],
    dateFormat: 'MM/DD/YYYY', numberFormat: '1,234.56', dataResidency: 'In-country (Unity) — demo setting', status: 'Configuring',
  },
]

// -- §14.8 Institution categories -------------------------------------------

const CATEGORY_META: Record<InstitutionCategory, { code: string; description: string }> = {
  'Commercial Bank': { code: 'DMB', description: 'Deposit Money Bank — full commercial banking licence.' },
  'Merchant Bank': { code: 'MB', description: 'Merchant banking — wholesale, corporate and investment services.' },
  'Non-Interest Bank': { code: 'NIB', description: 'Non-interest (Islamic) banking under a Shariah-compliant model.' },
  'Payment Service Bank': { code: 'PSB', description: 'Payment service bank — payments, wallets and agency banking.' },
  'Savings & Loans Bank': { code: 'SLB', description: 'Savings and loans — retail savings and mortgage lending.' },
  'Microfinance Bank': { code: 'MFB', description: 'Microfinance — small-ticket credit and financial inclusion.' },
  'Custody & Trust Bank': { code: 'CTB', description: 'Custody and trust — safekeeping, fund and trust services.' },
  'Regional Bank': { code: 'RB', description: 'Regional bank — sub-national deposit-taking franchise.' },
}

export const INSTITUTION_CATEGORY_CONFIGS: InstitutionCategoryConfig[] = INSTITUTION_CATEGORIES.map((name, i) => ({
  id: demoUuid(NS, 600 + i),
  name,
  code: CATEGORY_META[name].code,
  description: CATEGORY_META[name].description,
  institutionCount: INSTITUTIONS.filter((inst) => inst.category === name).length,
  status: 'Active',
}))

// -- §16 admin notification subscriptions -----------------------------------

const CATEGORY_LABELS: Record<NotificationCategory, string> = {
  'task-assigned': 'Tasks assigned',
  'review-required': 'Review required',
  'approval-required': 'Approval required',
  'return-deadline': 'Regulatory return deadlines',
  'information-request-deadline': 'Information request deadlines',
  'early-warning': 'Early warning escalations',
  'corrective-action-overdue': 'Corrective action overdue',
  system: 'System notifications',
}

export const NOTIFICATION_CATEGORY_LABELS = CATEGORY_LABELS

const DEFAULT_CHANNELS: NotificationChannel[] = ['in-app', 'email (simulated)']

export const NOTIFICATION_SUBSCRIPTIONS: NotificationSubscription[] = (
  Object.keys(CATEGORY_LABELS) as NotificationCategory[]
).map((category, i) => ({
  category,
  label: CATEGORY_LABELS[category],
  // Critical categories demo-subscribe by default; system + info default off for email.
  subscribed: category !== 'system',
  channels: category === 'early-warning' || category === 'corrective-action-overdue'
    ? ['in-app', 'email (simulated)', 'sms (simulated)']
    : category === 'system'
      ? ['in-app']
      : [...DEFAULT_CHANNELS],
  quietHours: i % 4 === 0,
}))

// -- §14.10 System settings (defaults) --------------------------------------

export const FEATURE_FLAGS: FeatureFlag[] = [
  { id: demoUuid(NS, 700), key: 'ai-assistant', label: 'AI Supervisory Assistant', description: 'Scripted demo assistant (§13.4) — no real AI.', enabled: true },
  { id: demoUuid(NS, 701), key: 'peer-benchmarking', label: 'Peer Benchmarking', description: '§13.3 confidentiality suppression for small peer groups.', enabled: true },
  { id: demoUuid(NS, 702), key: 'institution-portal', label: 'Institution Portal', description: 'Phase 6B institution-facing screens.', enabled: false },
  { id: demoUuid(NS, 703), key: 'simulated-dispatch', label: 'Simulated Correspondence Dispatch', description: 'Outgoing dispatch is simulated and labelled (§17.4).', enabled: true },
  { id: demoUuid(NS, 704), key: 'bulk-import', label: 'Institution Bulk Import', description: 'Simulated CSV import (no real file processing).', enabled: false },
]

export const EMAIL_TEMPLATES: EmailTemplate[] = [
  { id: demoUuid(NS, 710), key: 'user-provisioning', subject: 'Your Atheris Reg demo access is ready', body: 'Hello {name}, your {role} demo account has been provisioned in the prototype. Sign in with any demo password. (Simulated — no real email is sent.)', simulated: true },
  { id: demoUuid(NS, 711), key: 'password-reset', subject: 'Reset your Atheris Reg demo password', body: 'Hello {name}, a demo password reset was requested. Token: DEMO-RESET. (Simulated — no real email is sent.)', simulated: true },
  { id: demoUuid(NS, 712), key: 'access-review', subject: 'Quarterly access recertification (demo)', body: 'Hello {name}, please recertify the access of users reporting to you. (Simulated — no real email is sent.)', simulated: true },
]

export const DEFAULT_SYSTEM_SETTINGS: SystemSettings = {
  general: { organisationName: 'Meridia Banking Authority', defaultLandingRoute: '/app/dashboard', prototypeBanner: true, sessionTimeoutMinutes: 12 },
  brand: { productName: 'Atheris Reg', subtitle: 'BANKING SUPERVISION', themeLocked: true, accentPreset: 'Navy & Gold (design system)' },
  dateTime: { dateFormat: 'DD MMM YYYY', timezone: 'Africa/Port_Meridia (UTC+1)', weekStart: 'Monday' },
  numberCurrency: { currency: 'MRD', decimalPlaces: 2, thousandsSeparator: ',' },
  uploads: { maxFileMb: 25, allowedExtensions: '.pdf, .csv, .xlsx, .docx, .png, .jpg' },
  retention: { auditRetentionYears: 7, sessionLogRetentionDays: 90 },
  integrations: { coreBankingFeed: 'Disconnected (demo)', externalDataProvider: 'Disconnected (demo)' },
  featureFlags: FEATURE_FLAGS.map((f) => ({ ...f })),
  emailTemplates: EMAIL_TEMPLATES.map((t) => ({ ...t })),
}

// -- §14.9 Audit trail (illustrative seed over the story-world) -------------

const AUD = (
  n: number,
  timestamp: string,
  actorName: string,
  actorRole: string,
  action: string,
  module: string,
  recordRef: string,
  recordLink: string | undefined,
  institutionName: string | undefined,
  outcome: AuditEvent['outcome'],
  correlationId: string,
  detail?: string,
  changes?: AuditEvent['changes'],
): AuditEvent => ({
  id: demoUuid(NS, 800 + n),
  reference: `AUD-2026-${String(n + 1).padStart(4, '0')}`,
  timestamp,
  actorName,
  actorRole,
  action,
  module,
  recordRef,
  recordLink,
  institutionName,
  ip: `10.20.${(n % 9) + 1}.${40 + n}`,
  device: n % 2 === 0 ? 'Chrome · Windows 11' : 'Edge · macOS',
  outcome,
  correlationId,
  detail,
  changes,
})

export const AUDIT_SEED: AuditEvent[] = [
  AUD(0, isoDateTime(-1, 9, 12), 'Zainab Lawal', 'Legal/Enforcement Officer', 'Enforcement case authorised', 'Enforcement', 'ENF-2026-001', '/app/enforcement', 'Meridian Commercial Bank', 'Success', 'corr-enf-001', 'Authorised enforcement decision recorded on the AML transaction-monitoring case (demo).', [{ field: 'status', before: 'Under Legal Review', after: 'Authorised' }]),
  AUD(1, isoDateTime(-1, 11, 30), 'Amara Osei', 'Director of Supervision', 'Directive issued', 'Enforcement', 'DIR-2026-004', '/app/directives', 'Meridian Commercial Bank', 'Success', 'corr-enf-001', 'Supervisory directive issued under ENF-2026-001 (demo).'),
  AUD(2, isoDateTime(-2, 15, 5), 'Samuel Ike', 'Report Reviewer', 'Report routed for review', 'Intelligence & Reporting', 'RPT-2026-014', '/app/reports?report=RPT-2026-014', 'Meridian Commercial Bank', 'Success', 'corr-rpt-014', 'Meridian AML supervisory report routed to the Director for approval (demo).'),
  AUD(3, isoDateTime(-2, 16, 45), 'Amara Osei', 'Director of Supervision', 'Report changes requested', 'Intelligence & Reporting', 'RPT-2026-014', '/app/reports?report=RPT-2026-014', 'Meridian Commercial Bank', 'Success', 'corr-rpt-014', 'Recommended expansion of the AML transaction-monitoring section before approval (demo).'),
  AUD(4, isoDateTime(-3, 10, 20), 'Daniel Adeyemi', 'Supervisory Team Lead', 'Remediation closure approved', 'Remediation', 'CAP-2026-003', '/app/corrective-action-plans?cap=CAP-2026-003', 'Meridian Commercial Bank', 'Success', 'corr-cap-003', 'Closure of the AML remediation plan approved after validated evidence (demo).', [{ field: 'status', before: 'Validated', after: 'Closed' }]),
  AUD(5, isoDateTime(-3, 14, 0), 'Nkechi Balogun', 'Examiner', 'Finding raised', 'Findings', 'FND-2026-101', '/app/findings', 'Meridian Commercial Bank', 'Success', 'corr-cap-003', 'Draft finding raised during EXM-2026-014 fieldwork (demo).'),
  AUD(6, isoDateTime(-4, 8, 55), 'Samuel Tunde', 'System Administrator', 'Demo user provisioned', 'User Access & Administration', 'MBA-0007', '/app/admin/users', undefined, 'Simulated', 'corr-access-1', 'Provisioned examiner Nkechi Balogun and assigned the Examiner role. Provisioning email simulated — nothing real sent (§17.4).'),
  AUD(7, isoDateTime(-4, 9, 30), 'Samuel Tunde', 'System Administrator', 'Role assigned', 'User Access & Administration', 'EXAMINER', '/app/admin/roles', undefined, 'Simulated', 'corr-access-1', 'Assigned the Examiner role and Banking Supervision Team A portfolio to MBA-0007 (demo).'),
  AUD(8, isoDateTime(-5, 17, 10), 'Grace Mbeki', 'Institution Administrator', 'Return submitted', 'Regulatory Returns', 'SUB-2026-0141', '/app/returns', 'Meridian Commercial Bank', 'Success', 'corr-ret-141', 'Institution filed the overdue MPR-09 capital return via the portal (demo).'),
  AUD(9, isoDateTime(-5, 7, 40), 'Fatima Bello', 'Prudential Analyst', 'Return rejected', 'Regulatory Returns', 'SUB-2026-0143', '/app/returns', 'Vanguard Regional Bank', 'Success', 'corr-ret-143', 'Vanguard capital return rejected — CAR 6.4% below the demo threshold and reconciliation error.', [{ field: 'status', before: 'Under Review', after: 'Rejected' }]),
  AUD(10, isoDateTime(-6, 12, 15), 'Unknown', '—', 'Failed sign-in', 'Authentication', 'SESSION', '/app/admin/audit-trail', undefined, 'Failure', 'corr-auth-1', 'Blocked sign-in attempt from an unrecognised device (illustrative demo event).'),
  AUD(11, isoDateTime(-6, 13, 0), 'Amara Osei', 'Director of Supervision', 'Sanction imposed', 'Enforcement', 'SAN-2026-001', '/app/sanctions', 'Vanguard Regional Bank', 'Success', 'corr-enf-002', 'Licence suspension imposed under ENF-2026-002 (demo).'),
]

// -- Story anchors (Spec §17.5 one-story-world) -----------------------------

export const ADMIN_STORY = {
  /** System administrator identity that owns Journey D. */
  systemAdminUserId: ADMIN_USERS.find((u) => u.roles[0] === 'system-administrator')!.id,
  /** The seeded examiner used by Journey D step 6/7 verification. */
  examinerUserId: ADMIN_USERS.find((u) => u.roles[0] === 'examiner')!.id,
  /** Director identity for delegated user administration (§14.4). */
  directorUserId: ADMIN_USERS.find((u) => u.roles[0] === 'director-of-supervision')!.id,
  /** Institution administrator for Journey D step 8/9 (portal verification). */
  institutionAdminUserId: ADMIN_USERS.find((u) => u.roles[0] === 'institution-administrator')!.id,
  /** The user-access-request workflow (Journey D provisioning). */
  accessWorkflowId: WORKFLOWS.find((w) => w.name === 'User access request')!.id,
  /** Team A — the portfolio used in Journey D step 4. */
  teamAId: TEAM_RECORDS[0].id,
  /** Anchor audit correlation for the enforcement chain. */
  enforcementCorrelationId: 'corr-enf-001',
} as const

export const ADMIN_USER_ID_BY_STAFF = Object.fromEntries(
  ADMIN_USERS.map((u) => [u.staffId, u.id]),
) as Record<string, string>

export { INST_IDS }
