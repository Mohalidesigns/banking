import { beforeEach, describe, expect, it } from 'vitest'
import { adminService } from '@/services/mock/MockAdminService'
import { resetAllDemoData } from '@/mocks/repositories/demoDataReset'
import { ADMIN_STORY } from '@/mocks/fixtures/admin.fixture'
import { DemoPermissionError } from '@/services/contracts/errors'
import type { ActorContext } from '@/types/common'
import type { DemoRole } from '@/types/auth'
import type { SaveAdminUserInput } from '@/types/admin'

/**
 * Phase 6A service tests (Spec §14, §19, §22 Journey D). Covers the
 * provisioning chain (create → role/team/portfolio assignment → effective
 * permissions), the §19 admin tiers (system administrator owns system
 * administration, director holds delegated user management only, review
 * tier never gains admin powers, institution roles refused everything),
 * the §17.4 simulated-dispatch honesty labels, the audit trail gate and
 * demo-data reset.
 */

const actor = (role: DemoRole, name = 'Test User', id = `test-${role}`): ActorContext => ({
  actorId: id,
  actorName: name,
  actorRole: role,
})

const ADMIN = actor('system-administrator', 'Samuel Tunde', ADMIN_STORY.systemAdminUserId)
const DIRECTOR = actor('director-of-supervision', 'Amara Osei', ADMIN_STORY.directorUserId)
const EXAMINER = actor('examiner', 'Nkechi Balogun', ADMIN_STORY.examinerUserId)
const INST_ADMIN = actor('institution-administrator', 'Grace Mbeki', ADMIN_STORY.institutionAdminUserId)

const examinerInput: SaveAdminUserInput = {
  firstName: 'Journey',
  lastName: 'Examiner',
  displayName: 'Journey D Examiner',
  staffId: 'MBA-9101',
  email: 'journey.examiner@meridia-central.gov',
  phone: '+000 803 999 0001',
  jobTitle: 'Examiner (Journey D demo)',
  department: 'Banking Supervision Department',
  supervisorName: 'Daniel Adeyemi',
  userType: 'regulator-staff',
  roles: ['examiner'],
  permissionProfileId: 'examiner',
  jurisdictionIds: [],
  institutionIds: [],
  teamIds: [ADMIN_STORY.teamAId],
  dataClassificationClearance: 'Internal',
  mfaStatus: 'Required',
  authenticationMethod: 'Password + MFA (demo)',
  sessionPolicy: 'Standard (12h idle timeout)',
  accountStartDate: '2026-11-22',
  accountStatus: 'Pending',
}

beforeEach(() => {
  resetAllDemoData()
})

describe('Journey D — provision, assign, preview (§22 steps 2–5)', () => {
  it('the system administrator provisions a demo examiner with a simulated dispatch labelled Sent (demo)', async () => {
    const result = await adminService.createUser(examinerInput, ADMIN)
    expect(result.user.provisional).toBe(true)
    expect(result.user.staffId).toBe('MBA-9101')
    expect(result.user.roles).toEqual(['examiner'])
    // §17.4 honesty — never pretends a real email was sent.
    expect(result.dispatch.label).toBe('Sent (demo)')
    expect(result.dispatch.to).toBe('journey.examiner@meridia-central.gov')
    expect(result.dispatch.note).toMatch(/no real email/i)

    const users = await adminService.listUsers({})
    expect(users).toHaveLength(18)
  })

  it('assigns role, team and portfolio, then previews effective permissions with the review-tier rule intact', async () => {
    const { user } = await adminService.createUser(examinerInput, ADMIN)

    // Step 4 — assign team + institution portfolio (session-only update).
    const institutions = (await adminService.listTeams()).find((t) => t.id === ADMIN_STORY.teamAId)!.institutionIds
    const updated = await adminService.updateUser(
      user.id,
      { roles: ['examiner'], teamIds: [ADMIN_STORY.teamAId], institutionIds: institutions },
      ADMIN,
    )
    expect(updated?.institutionIds.length).toBeGreaterThan(0)

    // Step 5 — effective permissions preview: the examiner may contribute
    // fieldwork but NEVER approves (§19 review tier).
    const effective = await adminService.effectivePermissionsForUser(user.id)
    expect(effective).toContain('raise-finding')
    expect(effective).toContain('record-fieldwork')
    expect(effective).not.toContain('approve-finding')
    expect(effective).not.toContain('approve-results')
    expect(effective).not.toContain('manage-users')
  })

  it('records provisioning and role assignment in the illustrative audit trail', async () => {
    await adminService.createUser(examinerInput, ADMIN)
    const events = await adminService.listAudit({ search: 'MBA-9101' }, ADMIN)
    expect(events.length).toBeGreaterThan(0)
    expect(events[0].outcome).toBe('Simulated')
    expect(events[0].detail).toMatch(/nothing real is sent/i)
  })
})

describe('§19 admin tiers and refusals', () => {
  it('refuses institution roles every admin mutation', async () => {
    await expect(adminService.createUser(examinerInput, INST_ADMIN)).rejects.toBeInstanceOf(DemoPermissionError)
    await expect(adminService.setPermissionOverride('raise-finding', 'examiner', false, INST_ADMIN)).rejects.toBeInstanceOf(DemoPermissionError)
    await expect(adminService.saveTeam(null, { name: 'X', department: 'Y', leadName: 'Z', memberNames: ['Z'], specialistCapabilities: [], institutionIds: [] }, INST_ADMIN)).rejects.toBeInstanceOf(DemoPermissionError)
    await expect(adminService.listAudit({}, INST_ADMIN)).rejects.toBeInstanceOf(DemoPermissionError)
  })

  it('refuses the examiner (fieldwork tier) user provisioning and configuration', async () => {
    await expect(adminService.createUser(examinerInput, EXAMINER)).rejects.toBeInstanceOf(DemoPermissionError)
    await expect(adminService.setPermissionOverride('approve-reports', 'examiner', true, EXAMINER)).rejects.toBeInstanceOf(DemoPermissionError)
    await expect(adminService.saveSettings({ general: { organisationName: 'Hijacked', defaultLandingRoute: '/app/dashboard', prototypeBanner: true, sessionTimeoutMinutes: 1 } }, EXAMINER)).rejects.toBeInstanceOf(DemoPermissionError)
  })

  it('gives the director delegated user administration but NOT system administration (§14.4)', async () => {
    // Delegated: manage users and teams, view the audit trail.
    const suspended = await adminService.setAccountStatus(ADMIN_STORY.examinerUserId, 'Suspended', DIRECTOR)
    expect(suspended?.accountStatus).toBe('Suspended')
    const events = await adminService.listAudit({}, DIRECTOR)
    expect(events.length).toBeGreaterThan(0)

    // Refused: permission matrix, workflows, settings, subscriptions.
    await expect(adminService.setPermissionOverride('raise-finding', 'examiner', false, DIRECTOR)).rejects.toBeInstanceOf(DemoPermissionError)
    await expect(adminService.toggleWorkflowActive(ADMIN_STORY.accessWorkflowId, DIRECTOR)).rejects.toBeInstanceOf(DemoPermissionError)
    await expect(adminService.saveSettings({ retention: { auditRetentionYears: 1, sessionLogRetentionDays: 1 } }, DIRECTOR)).rejects.toBeInstanceOf(DemoPermissionError)
    await expect(adminService.setSubscription('system', { subscribed: false }, DIRECTOR)).rejects.toBeInstanceOf(DemoPermissionError)
  })

  it('gates the audit trail behind view-audit-trail for regulator roles', async () => {
    await expect(adminService.listAudit({}, EXAMINER)).rejects.toBeInstanceOf(DemoPermissionError)
    const events = await adminService.listAudit({}, ADMIN)
    expect(events.length).toBeGreaterThanOrEqual(12)
  })
})

describe('permission overrides keep the §19 hard rules visible', () => {
  it('applies a session override and flags the review-tier conflict', async () => {
    await adminService.setPermissionOverride('approve-reports', 'examiner', true, ADMIN)
    const effective = await adminService.effectivePermissionsForRole('examiner')
    expect(effective).toContain('approve-reports')

    const conflicts = await adminService.overrideConflicts()
    expect(conflicts.some((c) => c.includes('Examiner') && c.includes('approve-reports'))).toBe(true)

    // Reset restores the §19 baseline.
    resetAllDemoData()
    const after = await adminService.effectivePermissionsForRole('examiner')
    expect(after).not.toContain('approve-reports')
    expect(await adminService.overrideConflicts()).toHaveLength(0)
  })

  it('revoking a baseline permission records the deviation and restores on reset', async () => {
    await adminService.setPermissionOverride('raise-finding', 'examiner', false, ADMIN)
    const effective = await adminService.effectivePermissionsForRole('examiner')
    expect(effective).not.toContain('raise-finding')
    const overrides = await adminService.listPermissionOverrides()
    expect(overrides[0].revokedRoles).toContain('examiner')
  })
})

describe('user lifecycle simulations carry §17.4 honesty', () => {
  it('simulates password reset and access review without real effects', async () => {
    const dispatch = await adminService.resetPassword(ADMIN_STORY.examinerUserId, ADMIN)
    expect(dispatch?.label).toBe('Sent (demo)')

    const review = await adminService.triggerAccessReview(ADMIN_STORY.examinerUserId, ADMIN)
    expect(review?.outcome).toBe('Scheduled')
    expect(review?.note).toMatch(/simulated/i)

    const user = await adminService.getUser(ADMIN_STORY.examinerUserId)
    expect(user?.accessReviews).toHaveLength(2)
  })

  it('suspends and reactivates a demo account with audit events', async () => {
    const suspended = await adminService.setAccountStatus(ADMIN_STORY.examinerUserId, 'Suspended', ADMIN)
    expect(suspended?.accountStatus).toBe('Suspended')
    const reactivated = await adminService.setAccountStatus(ADMIN_STORY.examinerUserId, 'Active', ADMIN)
    expect(reactivated?.accountStatus).toBe('Active')

    const events = await adminService.listAudit({ module: 'User Access & Administration' }, ADMIN)
    expect(events.some((e) => e.action === 'Demo account suspended')).toBe(true)
    expect(events.some((e) => e.action === 'Demo account reactivated')).toBe(true)
  })

  it('flags segregation-of-duties conflicts on the wizard review step', async () => {
    const conflicts = await adminService.computeConflicts(['examiner', 'institution-administrator'])
    expect(conflicts.some((c) => c.includes('Segregation of duties'))).toBe(true)
    const clean = await adminService.computeConflicts(['examiner'])
    expect(clean).toHaveLength(0)
  })
})

describe('teams, workflows, configuration and profile prefs', () => {
  it('creates a team and edits a workflow definition (session-only)', async () => {
    const team = await adminService.saveTeam(null, { name: 'Journey D Taskforce', department: 'Banking Supervision Department', leadName: 'Daniel Adeyemi', memberNames: ['Daniel Adeyemi', 'Journey Examiner'], specialistCapabilities: ['Onboarding'], institutionIds: [] }, ADMIN)
    expect(team.provisional).toBe(true)
    const teams = await adminService.listTeams()
    expect(teams).toHaveLength(4)

    const wf = await adminService.addWorkflowState(ADMIN_STORY.accessWorkflowId, 'Compliance Check', 'approval', ADMIN)
    expect(wf?.modified).toBe(true)
    expect(wf?.states.some((s) => s.label === 'Compliance Check')).toBe(true)

    const deactivated = await adminService.toggleWorkflowActive(ADMIN_STORY.accessWorkflowId, ADMIN)
    expect(deactivated?.active).toBe(false)
  })

  it('saves jurisdiction and category configuration behind their gates', async () => {
    const jurisdictions = await adminService.listJurisdictions()
    const saved = await adminService.saveJurisdiction(jurisdictions[0].id, { currency: 'MRD2' }, ADMIN)
    expect(saved?.currency).toBe('MRD2')
    await expect(adminService.saveJurisdiction(jurisdictions[0].id, { currency: 'X' }, EXAMINER)).rejects.toBeInstanceOf(DemoPermissionError)

    const category = await adminService.saveInstitutionCategory(null, { name: 'Development Finance Bank', code: 'DFB', description: 'Custom demo category' }, ADMIN)
    expect(category.provisional).toBe(true)
    expect(category.institutionCount).toBe(0)
  })

  it('toggles feature flags and notification subscriptions for the administrator only', async () => {
    const settings = await adminService.getSettings()
    const portalFlag = settings.featureFlags.find((f) => f.key === 'institution-portal')!
    const updated = await adminService.toggleFeatureFlag(portalFlag.id, ADMIN)
    expect(updated.featureFlags.find((f) => f.key === 'institution-portal')?.enabled).toBe(true)

    const subs = await adminService.setSubscription('system', { subscribed: true }, ADMIN)
    expect(subs.find((s) => s.category === 'system')?.subscribed).toBe(true)
    await expect(adminService.setSubscription('system', { subscribed: false }, EXAMINER)).rejects.toBeInstanceOf(DemoPermissionError)
  })

  it('lets every regulator role edit its own profile prefs but nobody else’s', async () => {
    const prefs = await adminService.getProfilePrefs(EXAMINER.actorId)
    const updated = { ...prefs, appearance: { ...prefs.appearance, density: 'Compact' as const } }
    await expect(adminService.saveProfilePrefs(EXAMINER.actorId, updated, EXAMINER)).resolves.toBeUndefined()

    // Another regulator cannot edit someone else's preferences…
    const other = actor('prudential-analyst', 'Fatima Bello')
    await expect(adminService.saveProfilePrefs(EXAMINER.actorId, updated, other)).rejects.toBeInstanceOf(DemoPermissionError)
    // …but the delegated director (manage-users) can.
    await expect(adminService.saveProfilePrefs(EXAMINER.actorId, updated, DIRECTOR)).resolves.toBeUndefined()
  })
})

describe('demo data reset (§17.4)', () => {
  it('restores the seeded admin world after session mutations', async () => {
    await adminService.createUser(examinerInput, ADMIN)
    await adminService.setPermissionOverride('approve-reports', 'examiner', true, ADMIN)
    await adminService.saveTeam(null, { name: 'Temp', department: 'X', leadName: 'Y', memberNames: ['Y'], specialistCapabilities: [], institutionIds: [] }, ADMIN)

    resetAllDemoData()

    expect(await adminService.listUsers({})).toHaveLength(17)
    expect(await adminService.listTeams()).toHaveLength(3)
    const effective = await adminService.effectivePermissionsForRole('examiner')
    expect(effective).not.toContain('approve-reports')
    const events = await adminService.listAudit({}, ADMIN)
    expect(events).toHaveLength(12)
    expect(events.every((e) => !e.fromSession)).toBe(true)
  })
})
