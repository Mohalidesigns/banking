import { describe, expect, it } from 'vitest'
import { adminRepository } from '@/mocks/repositories/adminRepository'
import { ADMIN_STORY, PERMISSION_CATALOG, TEAM_RECORDS, WORKFLOWS } from '@/mocks/fixtures/admin.fixture'
import { INST_IDS } from '@/mocks/fixtures/institutions.fixture'

describe('admin fixture smoke', () => {
  it('seeds the 17 demo identities with derived portfolios', () => {
    const users = adminRepository.listUsers()
    expect(users).toHaveLength(17)
    const examiner = users.find((u) => u.staffId === 'MBA-0007')
    expect(examiner?.roles).toEqual(['examiner'])
    expect(examiner?.teamIds).toHaveLength(1)
    expect(examiner?.institutionIds.length).toBeGreaterThan(0)
    const instAdmin = users.find((u) => u.roles[0] === 'institution-administrator')
    expect(instAdmin?.portal?.institutionCode).toBe('MCB-001')
  })

  it('derives roles and teams from the §19 matrix and story-world', () => {
    const roles = adminRepository.listRoles()
    expect(roles).toHaveLength(17)
    expect(roles.find((r) => r.role === 'examiner')?.assignedUserCount).toBe(1)
    expect(TEAM_RECORDS[0].institutionIds).toContain(INST_IDS.meridian)
    expect(TEAM_RECORDS[0].activeExaminationCount).toBeGreaterThan(0)
    expect(WORKFLOWS).toHaveLength(7)
    expect(PERMISSION_CATALOG.length).toBeGreaterThan(60)
  })

  it('provisions, overrides permissions and records audit events; reset restores', () => {
    const created = adminRepository.createUser({
      firstName: 'Demo', lastName: 'Examiner', displayName: 'Demo Examiner', staffId: 'MBA-9001',
      email: 'demo.examiner@meridia-central.gov', phone: '+000 000 000 0000', jobTitle: 'Examiner (demo)',
      department: 'Banking Supervision Department', userType: 'regulator-staff', roles: ['examiner'],
      permissionProfileId: 'examiner', jurisdictionIds: [], institutionIds: [], teamIds: [TEAM_RECORDS[0].id],
      dataClassificationClearance: 'Internal', mfaStatus: 'Required', authenticationMethod: 'Password + MFA (demo)',
      sessionPolicy: 'Standard (12h idle timeout)', accountStartDate: '2026-11-22', accountStatus: 'Pending',
    })
    expect(created.provisional).toBe(true)
    expect(adminRepository.listUsers()).toHaveLength(18)
    adminRepository.setOverride('approve-reports', 'examiner', true)
    expect(adminRepository.effectivePermissionsForRole('examiner')).toContain('approve-reports')
    expect(adminRepository.overrideConflicts().length).toBeGreaterThan(0)
    const auditBefore = adminRepository.listAudit().length
    expect(auditBefore).toBeGreaterThan(12)
    expect(ADMIN_STORY.systemAdminUserId).toBeTruthy()
    adminRepository.reset()
    expect(adminRepository.listUsers()).toHaveLength(17)
    expect(adminRepository.effectivePermissionsForRole('examiner')).not.toContain('approve-reports')
    expect(adminRepository.listAudit()).toHaveLength(12)
  })
})
