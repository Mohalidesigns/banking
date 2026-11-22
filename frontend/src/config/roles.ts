import { PORTAL_NAV, REGULATOR_NAV, type NavItem, type NavSection } from '@/config/navigation'
import {
  DEMO_ROLE_LABELS,
  isInstitutionRole,
  type DemoAction,
  type DemoRole,
  type RolePermissionProfile,
} from '@/types/auth'

/**
 * Mock permission profiles for the 17 Spec §19 demo roles: visible
 * navigation, allowed page actions, scope, approval/export capability and
 * restricted areas. This is demo gating for the prototype only — a real
 * deployment enforces permissions server-side (Spec §18.6).
 */

const ALL_ACTIONS: DemoAction[] = [
  'view',
  'create-institution',
  'edit-institution',
  'assign-team',
  'import-institutions',
  'export',
  'approve',
  'manage-work-queue',
  'reassign-work',
  'add-note',
  'reset-demo-data',
  'create-examination',
  'record-fieldwork',
  'review-procedures',
  'approve-results',
  'request-information',
  'manage-library',
  'upload-evidence',
  'review-evidence',
  'raise-finding',
  'review-finding',
  'approve-finding',
  'respond-finding',
  'manage-remediation',
  'validate-remediation',
  'close-remediation',
  'submit-assessment',
  'approve-assessment',
  'manage-plans',
  'approve-plans',
  'review-submission',
  'approve-submission',
  'manage-return-templates',
  'create-analyst-review',
  'manage-alerts',
  'review-prudential',
  'approve-prudential',
  'run-stress-test',
  'manage-indicator-thresholds',
  // Phase 4A — regulatory administration (Spec §10)
  'manage-frameworks',
  'manage-obligations',
  'manage-correspondence',
  'approve-correspondence',
  // Phase 4B — specialist supervisory domains (Spec §9)
  'manage-specialist-assessments',
  'record-specialist-checklist',
  'approve-specialist-report',
  // Phase 5A — enforcement & supervisory intervention (Spec §12)
  'manage-enforcement',
  'review-enforcement',
  'approve-enforcement',
  'respond-enforcement',
  // Phase 5B — intelligence & reporting (Spec §13)
  'manage-reports',
  'review-reports',
  'approve-reports',
  'use-ai-assistant',
]

/**
 * Phase 6A — user access management & system administration (Spec §14).
 * The system administrator owns system administration; these actions are
 * NOT part of ALL_ACTIONS because supervisory approval tiers must not
 * silently inherit system-administration powers (separation of duties,
 * §14.3). The Director of Supervision receives delegated user
 * administration only (§14.4 example matrix).
 */
const ADMIN_ACTIONS: DemoAction[] = [
  'manage-users',
  'manage-roles',
  'manage-permissions',
  'manage-teams',
  'configure-workflows',
  'configure-jurisdictions',
  'configure-institution-categories',
  'manage-notification-settings',
  'view-audit-trail',
  'manage-system-settings',
]

const WORK_ACTIONS: DemoAction[] = ['view', 'manage-work-queue', 'add-note']

/** Fieldwork contribution (execute procedures, capture evidence, raise findings). */
const FIELDWORK_ACTIONS: DemoAction[] = [
  'record-fieldwork',
  'upload-evidence',
  'raise-finding',
  'request-information',
  // Phase 4B — examiners record specialist checklist conclusions and
  // evidence receipts during fieldwork, but never manage or approve.
  'record-specialist-checklist',
  // Phase 5B — examiners may use the scripted AI assistant (e.g. drafting a
  // finding from supplied evidence, §13.4) but never manage reports.
  'use-ai-assistant',
]

/** Review tier: may review but never approve (Spec §19 canApprove = false). */
const REVIEW_ACTIONS: DemoAction[] = [
  'create-examination',
  'record-fieldwork',
  'review-procedures',
  'request-information',
  'manage-library',
  'upload-evidence',
  'review-evidence',
  'raise-finding',
  'review-finding',
  'manage-remediation',
  'validate-remediation',
  'submit-assessment',
  // Phase 3A — off-site surveillance and returns review tier
  'review-submission',
  'create-analyst-review',
  'manage-alerts',
  // Phase 3B — prudential review tier (never approves: §19 canApprove = false)
  'review-prudential',
  'run-stress-test',
  // Phase 4A — examiners draft/review correspondence (e.g. information
  // requests raised during fieldwork) but never approve or send.
  'manage-correspondence',
  // Phase 4B — review tier runs specialist assessments (create, evidence
  // requests, checklist, draft reports) but never issues or completes them.
  'manage-specialist-assessments',
  'record-specialist-checklist',
  // Phase 5B — review tier drafts and routes supervisory reports and may
  // request changes, but NEVER approves them (§19 canApprove = false);
  // the AI assistant is a scripted drafting aid (§13.4).
  'manage-reports',
  'review-reports',
  'use-ai-assistant',
]

/** Approval tier: team lead and above may approve results/findings/closure. */
const APPROVAL_ACTIONS: DemoAction[] = [
  'create-examination',
  'record-fieldwork',
  'review-procedures',
  'approve-results',
  'request-information',
  'manage-library',
  'upload-evidence',
  'review-evidence',
  'raise-finding',
  'review-finding',
  'approve-finding',
  'manage-remediation',
  'validate-remediation',
  'close-remediation',
  'submit-assessment',
  'manage-plans',
  // Phase 3A — team lead and above also accept/reject returns and manage
  // return templates and early-warning alerts.
  'review-submission',
  'approve-submission',
  'manage-return-templates',
  'create-analyst-review',
  'manage-alerts',
  // Phase 3B — approval tier accepts/rejects prudential submissions, approves
  // stress runs and maintains the indicator threshold catalogue.
  'review-prudential',
  'approve-prudential',
  'run-stress-test',
  'manage-indicator-thresholds',
  // Phase 4A — approval tier maintains frameworks/obligations and runs the
  // correspondence approve/send-demo workflow (Spec §10.3).
  'manage-frameworks',
  'manage-obligations',
  'manage-correspondence',
  'approve-correspondence',
  // Phase 4B — approval tier issues specialist reports (demo) and records
  // the final conclusion/maturity of an assessment (Spec §9).
  'manage-specialist-assessments',
  'record-specialist-checklist',
  'approve-specialist-report',
  // Phase 5A — the approval tier drafts/reviews enforcement cases, directives
  // and sanctions, but authorised enforcement approval (issue/impose/close)
  // is reserved for assistant director and above (Spec §19 tiers).
  'manage-enforcement',
  'review-enforcement',
  // Phase 5B — the approval tier owns the full report lifecycle: draft,
  // review, approve and run the simulated export ('Generated (demo)').
  'manage-reports',
  'review-reports',
  'approve-reports',
  'use-ai-assistant',
]

type ProfileSeed = Omit<RolePermissionProfile, 'role' | 'label'>

const seeds: Record<DemoRole, ProfileSeed> = {
  'system-administrator': {
    portal: false,
    allowedActions: [
      'view',
      'export',
      'import-institutions',
      'reset-demo-data',
      // Phase 6A — owns user access management & system administration
      // (Spec §14); never a supervisory approver (canApprove = false).
      ...ADMIN_ACTIONS,
      'manage-own-profile',
    ],
    scope: 'authority',
    canApprove: false,
    canExport: true,
    restrictedAreas: ['Supervisory approvals', 'Examination fieldwork'],
  },
  'director-of-supervision': {
    portal: false,
    // Phase 6A — delegated user administration (§14.4): manage users/teams
    // and view the audit trail, but not the full system-administration set.
    allowedActions: [...ALL_ACTIONS, 'manage-users', 'manage-teams', 'view-audit-trail', 'manage-own-profile'],
    scope: 'authority',
    canApprove: true,
    canExport: true,
    restrictedAreas: [],
  },
  'deputy-director': {
    portal: false,
    visibleNavSections: [
      'overview',
      'institutions',
      'surveillance',
      'examinations',
      'prudential',
      'specialist',
      'regulatory',
      'action',
      'intelligence',
    ],
    allowedActions: ALL_ACTIONS.filter((a) => a !== 'reset-demo-data'),
    scope: 'authority',
    canApprove: true,
    canExport: true,
    restrictedAreas: ['System settings'],
  },
  'assistant-director': {
    portal: false,
    visibleNavSections: [
      'overview',
      'institutions',
      'surveillance',
      'examinations',
      'prudential',
      'specialist',
      'regulatory',
      'action',
      'intelligence',
    ],
    allowedActions: [
      'view',
      'edit-institution',
      'assign-team',
      'export',
      'approve',
      'manage-work-queue',
      'reassign-work',
      'add-note',
      ...APPROVAL_ACTIONS,
      'approve-assessment',
      'approve-plans',
      // Phase 5A — assistant director and above hold authorised enforcement
      // approval (Spec §12.2 wizard step 7, Spec §19).
      'approve-enforcement',
    ],
    scope: 'department',
    canApprove: true,
    canExport: true,
    restrictedAreas: ['System settings', 'Institution registration'],
  },
  'supervisory-team-lead': {
    portal: false,
    visibleNavSections: [
      'overview',
      'institutions',
      'surveillance',
      'examinations',
      'prudential',
      'intelligence',
    ],
    allowedActions: [
      'view',
      'edit-institution',
      'assign-team',
      'export',
      'approve',
      'manage-work-queue',
      'reassign-work',
      'add-note',
      ...APPROVAL_ACTIONS,
    ],
    scope: 'team',
    canApprove: true,
    canExport: true,
    restrictedAreas: ['Enforcement actions', 'System administration'],
  },
  'principal-examiner': {
    portal: false,
    visibleNavSections: ['overview', 'institutions', 'examinations'],
    allowedActions: ['view', 'export', 'manage-work-queue', 'reassign-work', 'add-note', ...REVIEW_ACTIONS],
    scope: 'team',
    canApprove: false,
    canExport: true,
    restrictedAreas: ['Approvals', 'Enforcement actions', 'System administration'],
  },
  examiner: {
    portal: false,
    visibleNavSections: ['overview', 'examinations'],
    allowedActions: [...WORK_ACTIONS, ...FIELDWORK_ACTIONS],
    scope: 'team',
    canApprove: false,
    canExport: false,
    restrictedAreas: ['Approvals', 'Export', 'Institution editing'],
  },
  'prudential-analyst': {
    portal: false,
    visibleNavSections: ['overview', 'surveillance', 'prudential', 'institutions'],
    allowedActions: [
      'view',
      'export',
      'add-note',
      // Phase 3A — the analyst tier owns off-site surveillance workflows
      'review-submission',
      'create-analyst-review',
      'manage-alerts',
      // Phase 3B — prudential analyst reviews and runs stress scenarios but
      // never approves submissions, stress runs or threshold changes.
      'review-prudential',
      'run-stress-test',
      // Phase 5B — analysts draft supervisory/intelligence reports and use
      // the scripted AI assistant, but never approve (§19).
      'manage-reports',
      'use-ai-assistant',
    ],
    scope: 'portfolio',
    canApprove: false,
    canExport: true,
    restrictedAreas: ['Examination fieldwork', 'Enforcement actions', 'Return acceptance/rejection', 'Prudential approvals', 'Indicator threshold changes'],
  },
  'risk-analyst': {
    portal: false,
    visibleNavSections: ['overview', 'surveillance', 'institutions'],
    allowedActions: [
      'view',
      'export',
      'add-note',
      'submit-assessment',
      'upload-evidence',
      'create-analyst-review',
      'manage-alerts',
      // Phase 5B — risk analysts draft intelligence reports and use the
      // scripted AI assistant, but never approve (§19).
      'manage-reports',
      'use-ai-assistant',
    ],
    scope: 'portfolio',
    canApprove: false,
    canExport: true,
    restrictedAreas: ['Examination fieldwork', 'Enforcement actions'],
  },
  'cybersecurity-specialist': {
    portal: false,
    visibleNavSections: ['overview', 'examinations', 'specialist'],
    allowedActions: [
      'view',
      'export',
      'add-note',
      'record-fieldwork',
      'upload-evidence',
      'raise-finding',
      // Phase 4B — domain specialists record checklist conclusions and
      // evidence reviews in their specialist domains (never manage/approve).
      'record-specialist-checklist',
      // Phase 5B — domain specialists use the scripted AI assistant.
      'use-ai-assistant',
    ],
    scope: 'authority',
    canApprove: false,
    canExport: true,
    restrictedAreas: ['Enforcement actions', 'Institution editing'],
  },
  'aml-specialist': {
    portal: false,
    visibleNavSections: ['overview', 'examinations', 'specialist'],
    allowedActions: [
      'view',
      'export',
      'add-note',
      'record-fieldwork',
      'upload-evidence',
      'raise-finding',
      // Phase 4B — domain specialists record checklist conclusions and
      // evidence reviews in their specialist domains (never manage/approve).
      'record-specialist-checklist',
      // Phase 5B — domain specialists use the scripted AI assistant.
      'use-ai-assistant',
    ],
    scope: 'authority',
    canApprove: false,
    canExport: true,
    restrictedAreas: ['Enforcement actions', 'Institution editing'],
  },
  'legal-enforcement-officer': {
    portal: false,
    visibleNavSections: ['overview', 'institutions', 'action', 'regulatory'],
    allowedActions: [
      'view',
      'export',
      'add-note',
      'review-finding',
      'manage-remediation',
      // Phase 4A — legal drafts/reviews enforcement-related correspondence and
      // maintains the framework library, but never approves outgoing letters.
      'manage-correspondence',
      'manage-frameworks',
      // Phase 5A — legal opens cases, drafts directives/sanctions and clears
      // legal review, but never holds the authorised approval (Spec §12.2:
      // a proposal is not a legally authorised enforcement decision).
      'manage-enforcement',
      'review-enforcement',
      // Phase 5B — legal drafts enforcement reports and uses the scripted
      // AI assistant, but never approves reports (§19).
      'manage-reports',
      'use-ai-assistant',
    ],
    scope: 'authority',
    canApprove: false,
    canExport: true,
    restrictedAreas: ['Examination fieldwork', 'Institution editing', 'Correspondence approval', 'Obligation register maintenance', 'Authorised enforcement approval'],
  },
  'report-reviewer': {
    portal: false,
    visibleNavSections: ['overview', 'intelligence'],
    allowedActions: [
      'view',
      'export',
      'add-note',
      // Phase 5B — the report reviewer's core purpose (§13.1): review
      // routed reports and request changes, but NEVER approve them;
      // may use the scripted AI assistant as a review aid.
      'review-reports',
      'use-ai-assistant',
    ],
    scope: 'authority',
    canApprove: false,
    canExport: true,
    restrictedAreas: ['Examination fieldwork', 'Enforcement actions', 'Report approval'],
  },
  'read-only-supervisor': {
    portal: false,
    visibleNavSections: [
      'overview',
      'institutions',
      'surveillance',
      'examinations',
      'prudential',
      'specialist',
      'regulatory',
      'action',
      'intelligence',
    ],
    allowedActions: ['view'],
    scope: 'authority',
    canApprove: false,
    canExport: false,
    restrictedAreas: ['All write actions', 'Export', 'Approvals'],
  },
  'institution-administrator': {
    portal: true,
    allowedActions: [
      'view',
      'add-note',
      'respond-finding',
      'manage-remediation',
      'upload-evidence',
      'respond-enforcement',
      // Phase 6B — institution portal actions (Spec §15/§11.4). The
      // administrator runs the organisation: returns, requests,
      // remediation, acknowledgements, users and the organisation profile.
      'submit-return',
      'respond-information-request',
      'submit-remediation-update',
      'acknowledge-communication',
      'manage-organisation-users',
      'manage-organisation-profile',
    ],
    scope: 'institution',
    canApprove: false,
    canExport: true,
    restrictedAreas: ['All regulator supervision screens', 'Finding approval', 'Remediation closure'],
  },
  'institution-submitter': {
    portal: true,
    visiblePortalNav: [
      '/portal/dashboard',
      '/portal/returns',
      '/portal/requests',
      '/portal/remediation',
      '/portal/messages',
      '/portal/documents',
    ],
    allowedActions: [
      'view',
      'respond-finding',
      'upload-evidence',
      'respond-enforcement',
      // Phase 6B — the submitter prepares and lodges the institution's
      // regulatory content but never administers users or the profile.
      'submit-return',
      'respond-information-request',
      'submit-remediation-update',
      'acknowledge-communication',
    ],
    scope: 'institution',
    canApprove: false,
    canExport: false,
    restrictedAreas: ['Organisation user administration', 'Finding approval', 'Remediation closure'],
  },
  'institution-viewer': {
    portal: true,
    visiblePortalNav: ['/portal/dashboard', '/portal/documents', '/portal/messages'],
    allowedActions: ['view'],
    scope: 'institution',
    canApprove: false,
    canExport: false,
    restrictedAreas: ['Return submissions', 'Remediation responses', 'Organisation users'],
  },
}

export const ROLE_PROFILES: Record<DemoRole, RolePermissionProfile> = Object.fromEntries(
  (Object.keys(seeds) as DemoRole[]).map((role) => {
    const seed = seeds[role]
    // Phase 6A — every regulator role may edit its own profile & preferences
    // (§14.11 My Profile); institution roles manage theirs in the portal (6B).
    const allowedActions: DemoAction[] = seed.portal
      ? seed.allowedActions
      : [...new Set<DemoAction>([...seed.allowedActions, 'manage-own-profile'])]
    return [role, { role, label: DEMO_ROLE_LABELS[role], ...seed, allowedActions }]
  }),
) as Record<DemoRole, RolePermissionProfile>

export const getRoleProfile = (role: DemoRole): RolePermissionProfile => ROLE_PROFILES[role]

export const can = (role: DemoRole, action: DemoAction): boolean =>
  ROLE_PROFILES[role].allowedActions.includes(action)

/** Regulator nav sections visible to a role (Spec §19). */
export function visibleRegulatorNav(role: DemoRole): NavSection[] {
  const profile = ROLE_PROFILES[role]
  if (isInstitutionRole(role)) return []
  if (!profile.visibleNavSections) return REGULATOR_NAV
  return REGULATOR_NAV.filter((section) => profile.visibleNavSections!.includes(section.id))
    .map((section) => ({ ...section, items: [...section.items] }))
    .filter((section) => section.items.length > 0)
}

/** Portal nav items visible to an institution role (Spec §19). */
export function visiblePortalNav(role: DemoRole): NavItem[] {
  const profile = ROLE_PROFILES[role]
  if (!profile.visiblePortalNav) return PORTAL_NAV
  return PORTAL_NAV.filter((item) => profile.visiblePortalNav!.includes(item.path))
}
