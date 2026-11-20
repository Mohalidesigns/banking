import { beforeEach, describe, expect, it } from 'vitest'
import { enforcementService } from '@/services/mock/MockEnforcementService'
import { findingService } from '@/services/mock/MockFindingService'
import { remediationService } from '@/services/mock/MockRemediationService'
import { resetAllDemoData } from '@/mocks/repositories/demoDataReset'
import { FINDINGS } from '@/mocks/fixtures/supervision.fixture'
import { ENFORCEMENT_CASE_ID_BY_REF, DIRECTIVE_ID_BY_REF, SANCTION_ID_BY_REF, CAP_ID_BY_REF, FINDING_ID_BY_REF } from '@/mocks/fixtures/storyRefs'
import { DemoPermissionError } from '@/services/contracts/errors'
import type { ActorContext } from '@/types/common'
import type { DemoRole } from '@/types/auth'

/**
 * Phase 5A — enforcement workflow service tests (Spec §12, §19, §21).
 * Proves the Phase-5 acceptance chain (an approved finding progressing
 * through a directive, remediation and closure review) and the role gates:
 * legal drafts/reviews but never approves; authorised approval unlocks
 * directive issuance and sanction imposition; institution roles only
 * respond and request extensions; closure is regulator-only.
 */

const actor = (role: DemoRole, name = 'Test User'): ActorContext => ({
  actorId: `test-${role}`,
  actorName: name,
  actorRole: role,
})

const LEGAL = actor('legal-enforcement-officer', 'Zainab Lawal')
const DIRECTOR = actor('director-of-supervision', 'Amara Osei')
const DEPUTY = actor('deputy-director', 'Tunde Bakare')
const INSTITUTION = actor('institution-administrator', 'Grace Mbeki')
const READONLY = actor('read-only-supervisor', 'Rory Read')

const findingByRef = (ref: string) => FINDINGS.find((f) => f.reference === ref)!

beforeEach(() => {
  resetAllDemoData()
})

describe('Phase-5 acceptance chain (§21): FND-2026-101 → ENF-2026-001 → DIR-2026-004 → CAP-2026-003 → closure review', () => {
  it('resolves every link of the acceptance chain across the four registers', async () => {
    // 1. The approved finding (confirmed and in remediation).
    const fnd = await findingService.getById(FINDING_ID_BY_REF['FND-2026-101'])
    expect(fnd).toBeDefined()
    expect(fnd!.reference).toBe('FND-2026-101')
    expect(['Confirmed', 'Remediation In Progress']).toContain(fnd!.status)
    expect(fnd!.correctiveActionRef).toBe('CAP-2026-003')

    // 2. The enforcement case carries the finding, the directive, the CAP and
    //    the authorised approval that makes the measure legal (Spec §12.2).
    const kase = await enforcementService.getCase('ENF-2026-001')
    expect(kase).toBeDefined()
    expect(kase!.id).toBe(ENFORCEMENT_CASE_ID_BY_REF['ENF-2026-001'])
    expect(kase!.findingRefs).toContain('FND-2026-101')
    expect(kase!.findingIds).toContain(FINDING_ID_BY_REF['FND-2026-101'])
    expect(kase!.directiveRefs).toContain('DIR-2026-004')
    expect(kase!.capRefs).toContain('CAP-2026-003')
    expect(kase!.basis.map((b) => b.citation)).toContain('MBA/AML/2023 §6.3')
    expect(kase!.basis.find((b) => b.citation === 'MBA/AML/2023 §6.3')!.requirementId).toBeTruthy()
    const approval = kase!.reviews.find((r) => r.stage === 'Authorised Approval' && r.decision === 'Approved')
    expect(approval).toBeDefined()
    expect(approval!.actorName).toBe('Amara Osei')

    // 3. The directive points back at the case, the finding and the CAP.
    const dir = await enforcementService.getDirective('DIR-2026-004')
    expect(dir).toBeDefined()
    expect(dir!.id).toBe(DIRECTIVE_ID_BY_REF['DIR-2026-004'])
    expect(dir!.caseRef).toBe('ENF-2026-001')
    expect(dir!.findingRefs).toContain('FND-2026-101')
    expect(dir!.capRefs).toContain('CAP-2026-003')
    expect(dir!.extensions.some((x) => x.status === 'Pending')).toBe(true)

    // 4. The remediation record is the SAME CAP (no parallel dataset).
    const cap = await remediationService.getByReference('CAP-2026-003')
    expect(cap).toBeDefined()
    expect(cap!.id).toBe(CAP_ID_BY_REF['CAP-2026-003'])
    expect(cap!.findingRef).toBe('FND-2026-101')
  })

  it('progresses the chain through remediation and the closure review to a closed case', async () => {
    // Remediation side: validate CAP-2026-003 and close it (regulator roles).
    const capId = CAP_ID_BY_REF['CAP-2026-003']
    const validated = await remediationService.validate(capId, true, 'Back-test and committee evidence verified (demo).', DEPUTY)
    expect(validated!.validationStatus).toBe('Validated')
    const closedCap = await remediationService.decideClosure(capId, true, 'All milestones complete (demo).', DIRECTOR)
    expect(closedCap!.status).toBe('Closed')

    // Enforcement side: closure review on ENF-2026-001.
    const staged = await enforcementService.requestCaseClosure('ENF-2026-001', LEGAL)
    expect(staged!.stage).toBe('Closure Review')
    const closed = await enforcementService.closeCase('ENF-2026-001', true, 'Directive complied with; CAP-2026-003 validated and closed (demo).', DIRECTOR)
    expect(closed!.status).toBe('Closed')
    expect(closed!.stage).toBe('Closed')
    expect(closed!.closure?.decision).toBe('Closed')
    expect(closed!.closure?.decidedByName).toBe('Amara Osei')
    expect(closed!.auditTrail.at(-1)!.action).toBe('Case closed')

    // The linked finding is closed through the remediation closure.
    const fnd = await findingService.getById(FINDING_ID_BY_REF['FND-2026-101'])
    expect(fnd!.status).toBe('Closed')
  })

  it('anchors the Vanguard showcase: ENF-2026-002 fed by EWA-2026-008 with the imposed licence suspension', async () => {
    const kase = await enforcementService.getCase('ENF-2026-002')
    expect(kase!.alertRefs).toContain('EWA-2026-008')
    expect(kase!.examinationRef).toBe('EXM-2026-012')
    expect(kase!.capRefs).toContain('CAP-2026-007')
    expect(kase!.basis.map((b) => b.citation)).toEqual(
      expect.arrayContaining(['MBA/PRU/2024 §3.1', 'MBA/PRU/2024 §9.1']),
    )
    expect(kase!.basis.find((b) => b.citation === 'MBA/PRU/2024 §3.1')!.requirementId).toBeTruthy()

    const sanction = await enforcementService.getSanction('SAN-2026-001')
    expect(sanction!.id).toBe(SANCTION_ID_BY_REF['SAN-2026-001'])
    expect(sanction!.status).toBe('Imposed')
    expect(sanction!.type).toBe('Licence Suspension')
    expect(sanction!.caseRef).toBe('ENF-2026-002')
    expect(sanction!.decidedByName).toBe('Amara Osei')
  })
})

describe('Enforcement role gating (§19) and the §12.2 authorised-decision hard rule', () => {
  it('lets legal open a case and clear review, but refuses the authorised approval', async () => {
    const created = await enforcementService.openCase(
      {
        institutionId: findingByRef('FND-2026-107').institutionId,
        title: 'CDD backlog enforcement — demo',
        measureType: 'Formal Warning',
        severity: 'Medium',
        findingRefs: ['FND-2026-107'],
        basis: [{ citation: 'MBA/AML/2023 §4.1', description: 'CDD refresh backlog (demo).' }],
        proposedAction: 'Issue a formal warning with a remediation schedule (demo).',
        evidenceRefs: [],
        summary: 'Demo case for gating tests.',
      },
      LEGAL,
    )
    expect(created.stage).toBe('Legal Review')
    expect(created.reviews.at(-1)!.decision).toBe('Submitted')

    const cleared = await enforcementService.reviewCase(created.reference, 'Legal Review', 'Cleared', 'Basis confirmed (demo).', LEGAL)
    expect(cleared!.stage).toBe('Authorised Approval')

    // Legal can NEVER record the authorised approval (canApprove = false).
    await expect(
      enforcementService.reviewCase(created.reference, 'Authorised Approval', 'Approved', 'Self-approval attempt (demo).', LEGAL),
    ).rejects.toBeInstanceOf(DemoPermissionError)

    // The director can.
    const approved = await enforcementService.reviewCase(created.reference, 'Authorised Approval', 'Approved', 'Authorised (demo).', DIRECTOR)
    expect(approved!.stage).toBe('Measure Issued')
  })

  it('refuses directive issuance before the authorised approval and allows it after', async () => {
    const created = await enforcementService.openCase(
      {
        institutionId: findingByRef('FND-2026-107').institutionId,
        title: 'Issuance-gate demo case',
        measureType: 'Corrective Directive',
        severity: 'High',
        findingRefs: ['FND-2026-107'],
        basis: [{ citation: 'MBA/AML/2023 §4.1', description: 'Demo basis.' }],
        proposedAction: 'Demo proposed action.',
        evidenceRefs: [],
        summary: 'Demo.',
      },
      LEGAL,
    )

    // HARD RULE: no directive before the authorised approval exists.
    await expect(
      enforcementService.issueDirective(
        {
          institutionId: created.institutionId,
          title: 'Premature directive',
          type: 'Corrective',
          caseRef: created.reference,
          findingRefs: ['FND-2026-107'],
          capRefs: [],
          citations: [],
          responseDeadline: '2026-12-31',
          directiveText: 'Demo.',
          requiredActions: [],
        },
        LEGAL,
      ),
    ).rejects.toThrow(/authorised approval/i)

    await enforcementService.reviewCase(created.reference, 'Legal Review', 'Cleared', undefined, LEGAL)
    await enforcementService.reviewCase(created.reference, 'Authorised Approval', 'Approved', undefined, DIRECTOR)

    const issued = await enforcementService.issueDirective(
      {
        institutionId: created.institutionId,
        title: 'Post-approval directive',
        type: 'Corrective',
        caseRef: created.reference,
        findingRefs: ['FND-2026-107'],
        capRefs: [],
        citations: ['MBA/AML/2023 §4.1'],
        responseDeadline: '2026-12-31',
        directiveText: 'Demo directive text.',
        requiredActions: [{ label: 'Demo action', deadline: '2026-12-31' }],
      },
      LEGAL,
    )
    expect(issued.status).toBe('Issued')
    expect(issued.reference).toMatch(/^DIR-\d{4}-\d{3}$/)

    const kase = await enforcementService.getCase(created.reference)
    expect(kase!.directiveRefs).toContain(issued.reference)
    expect(kase!.stage).toBe('Monitoring')
  })

  it('examiner and read-only roles cannot mutate enforcement at all', async () => {
    await expect(enforcementService.openCase(
      {
        institutionId: findingByRef('FND-2026-101').institutionId,
        title: 'Nope',
        measureType: 'Formal Warning',
        severity: 'Low',
        findingRefs: [],
        basis: [],
        proposedAction: 'Nope',
        evidenceRefs: [],
        summary: 'Nope',
      },
      actor('examiner', 'Nkechi Balogun'),
    )).rejects.toBeInstanceOf(DemoPermissionError)

    await expect(enforcementService.closeCase('ENF-2026-001', true, 'Nope', READONLY)).rejects.toBeInstanceOf(DemoPermissionError)
    await expect(enforcementService.addCaseMonitoring('ENF-2026-001', 'Nope', undefined, READONLY)).rejects.toBeInstanceOf(DemoPermissionError)
  })

  it('institution roles respond and request extensions but can never close or decide', async () => {
    const responded = await enforcementService.respondDirective(
      'DIR-2026-004',
      {
        respondedByName: '',
        respondedByOrg: 'Meridian Commercial Bank',
        position: 'Partially Accepted',
        responseText: 'Committee reinstatement scheduled (demo response).',
      },
      INSTITUTION,
    )
    expect(responded!.responses.at(-1)!.respondedByName).toBe('Grace Mbeki')

    const extended = await enforcementService.requestDirectiveExtension(
      'DIR-2026-004',
      { newDeadline: '2026-12-15', reason: 'Additional back-test weeks needed (demo).' },
      INSTITUTION,
    )
    const pending = extended!.extensions.filter((x) => x.status === 'Pending')
    expect(pending.length).toBe(2) // seeded request + the new one

    // Institution can never decide the extension, monitor or close.
    await expect(
      enforcementService.decideDirectiveExtension('DIR-2026-004', pending[0].id, true, undefined, INSTITUTION),
    ).rejects.toBeInstanceOf(DemoPermissionError)
    await expect(enforcementService.closeDirective('DIR-2026-004', true, 'Nope', INSTITUTION)).rejects.toBeInstanceOf(DemoPermissionError)

    // The director decides the newly-requested extension; the deadline moves.
    const mine = pending.at(-1)!
    expect(mine.newDeadline).toBe('2026-12-15')
    const decided = await enforcementService.decideDirectiveExtension('DIR-2026-004', mine.id, true, 'Granted (demo).', DIRECTOR)
    expect(decided!.responseDeadline).toBe('2026-12-15')
  })

  it('runs the full sanction lifecycle: propose → legal review → authorise → impose', async () => {
    const proposed = await enforcementService.proposeSanction(
      {
        institutionId: findingByRef('FND-2026-101').institutionId,
        caseRef: 'ENF-2026-001',
        type: 'Public Reprimand',
        severity: 'Medium',
        citations: ['MBA/AML/2023 §4.1'],
        summary: 'Demo reprimand proposal for the CDD backlog.',
      },
      LEGAL,
    )
    expect(proposed.status).toBe('Proposed')
    expect(proposed.summary).toMatch(/not a legally authorised enforcement decision/)

    // Imposing before approval is refused by the state rule.
    await expect(enforcementService.imposeSanction(proposed.reference, DIRECTOR)).rejects.toThrow(/approved/i)

    const cleared = await enforcementService.reviewSanction(proposed.reference, 'Cleared', 'Legal basis confirmed (demo).', LEGAL)
    expect(cleared!.status).toBe('Under Legal Review')

    // Legal cannot authorise.
    await expect(enforcementService.reviewSanction(proposed.reference, 'Approved', undefined, LEGAL)).rejects.toBeInstanceOf(DemoPermissionError)

    const approved = await enforcementService.reviewSanction(proposed.reference, 'Approved', 'Authorised (demo).', DIRECTOR)
    expect(approved!.status).toBe('Approved')
    expect(approved!.decidedByName).toBe('Amara Osei')

    const imposed = await enforcementService.imposeSanction(proposed.reference, DIRECTOR)
    expect(imposed!.status).toBe('Imposed')
    expect(imposed!.imposedDate).toBeTruthy()

    // The case now carries the sanction reference.
    const kase = await enforcementService.getCase('ENF-2026-001')
    expect(kase!.sanctionRefs).toContain(proposed.reference)

    // Institution appeals; director lifts.
    const appealed = await enforcementService.recordSanctionAppeal(proposed.reference, 'Institution disputes the characterisation (demo).', INSTITUTION)
    expect(appealed!.status).toBe('Under Appeal')
    const lifted = await enforcementService.liftSanction(proposed.reference, 'Appeal upheld (demo).', DIRECTOR)
    expect(lifted!.status).toBe('Lifted')
    expect(lifted!.closure).toBeDefined()
  })

  it('accepts reference-or-id lookups on all three registers', async () => {
    const byRef = await enforcementService.getCase('ENF-2026-002')
    const byId = await enforcementService.getCase(byRef!.id)
    expect(byId!.reference).toBe('ENF-2026-002')

    const dirById = await enforcementService.getDirective(DIRECTIVE_ID_BY_REF['DIR-2026-002'])
    expect(dirById!.reference).toBe('DIR-2026-002')

    const sanById = await enforcementService.getSanction(SANCTION_ID_BY_REF['SAN-2026-002'])
    expect(sanById!.reference).toBe('SAN-2026-002')
    expect(sanById!.status).toBe('Proposed')
    expect(sanById!.amountMM).toBe('250.0')
  })

  it('resetDemoData restores the seeded enforcement world after mutations', async () => {
    await enforcementService.closeCase('ENF-2026-001', true, 'Demo closure.', DIRECTOR)
    resetAllDemoData()
    const restored = await enforcementService.getCase('ENF-2026-001')
    expect(restored!.status).toBe('Open')
    expect(restored!.closure).toBeUndefined()
    const sanctions = await enforcementService.listSanctions({})
    expect(sanctions.map((s) => s.reference).sort()).toEqual(['SAN-2026-001', 'SAN-2026-002'])
  })
})
