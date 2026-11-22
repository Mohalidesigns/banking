import { beforeEach, describe, expect, it } from 'vitest'
import { intelligenceService } from '@/services/mock/MockIntelligenceService'
import { resetAllDemoData } from '@/mocks/repositories/demoDataReset'
import { FINANCIAL_SNAPSHOTS } from '@/mocks/fixtures/institutions.fixture'
import { INST_IDS } from '@/mocks/fixtures/institutions.fixture'
import { ENFORCEMENT_CASE_ID_BY_REF, REPORT_ID_BY_REF, SYSTEMIC_RISK_ID_BY_REF } from '@/mocks/fixtures/storyRefs'
import { SUPERVISORY_REPORTS, AI_CONVERSATIONS, INTELLIGENCE_REPORTS } from '@/mocks/fixtures/intelligence.fixture'
import { DemoPermissionError } from '@/services/contracts/errors'
import type { ActorContext } from '@/types/common'
import type { DemoRole } from '@/types/auth'

/**
 * Phase 5B — intelligence & reporting workflow service tests (Spec §13, §19,
 * §22 Journey E). Proves: the §13.1 report lifecycle with the review-tier-
 * never-approves rule and the honest 'Generated (demo)' terminal state; the
 * snapshot-derived industry aggregates and benchmark statistics (one
 * story-world, no parallel figures); the §13.3 confidentiality suppression;
 * the scripted AI assistant's permanent 'Demo AI response' labelling and
 * role gates; and the Journey E step-6 draft intelligence report anchored
 * to the Q4 2026 thematic cycle.
 */

const actor = (role: DemoRole, name = 'Test User'): ActorContext => ({
  actorId: `test-${role}`,
  actorName: name,
  actorRole: role,
})

const ANALYST = actor('prudential-analyst', 'Fatima Bello')
const PRINCIPAL = actor('principal-examiner', 'Daniel Adeyemi')
const REVIEWER = actor('report-reviewer', 'Rita Reviewer')
const DEPUTY = actor('deputy-director', 'Tunde Bakare')
const READONLY = actor('read-only-supervisor', 'Rory Read')
const INSTITUTION = actor('institution-administrator', 'Grace Mbeki')

beforeEach(() => {
  resetAllDemoData()
})

describe('§13.1 report catalogue and story anchors', () => {
  it('exposes exactly the thirteen §13.1 report types', async () => {
    const defs = await intelligenceService.listReportDefinitions()
    expect(defs).toHaveLength(13)
    const codes = defs.map((d) => d.code)
    for (const c of ['RPT-EXM', 'RPT-RSK', 'RPT-PRU', 'RPT-CAP', 'RPT-ASQ', 'RPT-LIQ', 'RPT-GOV', 'RPT-CYB', 'RPT-AML', 'RPT-CPC', 'RPT-ENF', 'RPT-IND', 'RPT-PLN']) {
      expect(codes).toContain(c)
    }
  })

  it('anchors RPT-2026-014 to the Journey C chain with live links', async () => {
    const rpt = await intelligenceService.getReport('RPT-2026-014')
    expect(rpt).toBeDefined()
    expect(rpt!.id).toBe(REPORT_ID_BY_REF['RPT-2026-014'])
    expect(rpt!.status).toBe('In Review')
    expect(rpt!.reviewerName).toBe('Hauwa Sadiq')
    const byRef = new Map(rpt!.sourceRefs.map((s) => [s.ref, s]))
    expect(byRef.get('FND-2026-101')?.link).toMatch(/^\/app\/findings\//)
    expect(byRef.get('CAP-2026-003')?.link).toBe('/app/corrective-action-plans?cap=CAP-2026-003')
    expect(byRef.get('DIR-2026-004')?.link).toBe('/app/directives?reference=DIR-2026-004')
    expect(byRef.get('ENF-2026-001')?.link).toBe(`/app/enforcement/${ENFORCEMENT_CASE_ID_BY_REF['ENF-2026-001']}`)
    expect(byRef.get('EXM-2026-014')?.link).toMatch(/^\/app\/examinations\//)
    expect(byRef.get('THC-2026-Q4')?.link).toMatch(/^\/app\/intelligence/)
  })
})

describe('§13.1 report lifecycle and §19 gating', () => {
  it('runs build → route → changes-requested → re-route → approve → Generated (demo) with tier separation', async () => {
    const built = await intelligenceService.buildReport(
      {
        typeCode: 'RPT-ASQ',
        title: 'Meridian asset quality deep-dive (demo)',
        institutionId: INST_IDS.meridian,
        period: 'Q4 2026',
        sectionKeys: ['exec', 'analysis', 'conclusions'],
        dataScope: 'Sample-based',
      },
      ANALYST,
    )
    expect(built.status).toBe('Draft')
    expect(built.reference).toMatch(/^RPT-\d{4}-\d{3}$/)
    expect(built.sections.map((s) => s.key)).toEqual(['exec', 'analysis', 'conclusions'])

    const routed = await intelligenceService.routeReportForReview(built.id, 'Daniel Adeyemi', PRINCIPAL)
    expect(routed!.status).toBe('In Review')

    // Review tier NEVER approves (§19 canApprove = false).
    await expect(intelligenceService.approveReport(built.id, 'nope', PRINCIPAL)).rejects.toBeInstanceOf(DemoPermissionError)

    const returned = await intelligenceService.requestReportChanges(built.id, 'Add the large-exposure annex (demo).', REVIEWER)
    expect(returned!.status).toBe('Returned')
    expect(returned!.comments.at(-1)!.text).toContain('large-exposure annex')

    const rerouted = await intelligenceService.routeReportForReview(built.id, undefined, PRINCIPAL)
    expect(rerouted!.status).toBe('In Review')

    const approved = await intelligenceService.approveReport(built.id, 'Figures reconcile (demo).', DEPUTY)
    expect(approved!.status).toBe('Approved')

    const generated = await intelligenceService.generateReport(built.id, DEPUTY)
    expect(generated!.status).toBe('Generated (demo)')
    expect(generated!.generatedByName).toBe('Tunde Bakare')
    expect(generated!.generationNote).toMatch(/SIMULATION/)
    const actions = generated!.approvalTrail.map((e) => e.action)
    expect(actions).toContain('Routed for review')
    expect(actions).toContain('Changes requested')
    expect(actions).toContain('Approved')
    expect(actions).toContain('Generated (demo)')
  })

  it('refuses the simulated export before approval (honest lifecycle)', async () => {
    const built = await intelligenceService.buildReport(
      { typeCode: 'RPT-IND', title: 'Unapproved industry note (demo)', portfolio: 'All supervised institutions', period: 'Q4 2026', sectionKeys: ['exec'], dataScope: 'Portfolio-wide' },
      PRINCIPAL,
    )
    await intelligenceService.routeReportForReview(built.id, undefined, PRINCIPAL)
    const generated = await intelligenceService.generateReport(built.id, DEPUTY)
    expect(generated).toBeUndefined()
    const after = await intelligenceService.getReport(built.id)
    expect(after!.status).toBe('In Review')
  })

  it('refuses institution roles and read-only supervisors on every mutation', async () => {
    await expect(
      intelligenceService.buildReport(
        { typeCode: 'RPT-EXM', title: 'Portal attempt', institutionId: INST_IDS.meridian, period: 'Q4 2026', sectionKeys: ['exec'], dataScope: 'Full institution' },
        INSTITUTION,
      ),
    ).rejects.toBeInstanceOf(DemoPermissionError)
    await expect(intelligenceService.addReportComment('RPT-2026-014', 'hello', INSTITUTION)).rejects.toBeInstanceOf(DemoPermissionError)
    await expect(
      intelligenceService.buildReport(
        { typeCode: 'RPT-EXM', title: 'Read-only attempt', institutionId: INST_IDS.meridian, period: 'Q4 2026', sectionKeys: ['exec'], dataScope: 'Full institution' },
        READONLY,
      ),
    ).rejects.toBeInstanceOf(DemoPermissionError)
    await expect(intelligenceService.approveReport('RPT-2026-014', undefined, READONLY)).rejects.toBeInstanceOf(DemoPermissionError)
  })

  it('lets the report reviewer request changes but never approve', async () => {
    await expect(intelligenceService.approveReport('RPT-2026-014', 'try', REVIEWER)).rejects.toBeInstanceOf(DemoPermissionError)
    const returned = await intelligenceService.requestReportChanges('RPT-2026-014', 'Cross-check the enforcement timeline (demo).', REVIEWER)
    expect(returned!.status).toBe('Returned')
  })
})

describe('§13.2 industry intelligence over the one story-world', () => {
  it('derives the aggregate overview from the shared snapshots (no parallel figures)', async () => {
    const overview = await intelligenceService.industryOverview()
    expect(overview.institutionCount).toBe(49)
    expect(overview.trend).toHaveLength(8)
    expect(overview.periodLabel).toBe('Q3 2026')

    // Recompute the asset-weighted CAR for the latest period by hand.
    const snaps = FINANCIAL_SNAPSHOTS.filter((s) => s.periodLabel === 'Q3 2026')
    const totalAssets = snaps.reduce((sum, s) => sum + Number(s.totalAssetsMM), 0)
    const expectedCar = Number(
      (snaps.reduce((sum, s) => sum + s.capitalAdequacyPct * Number(s.totalAssetsMM), 0) / totalAssets).toFixed(1),
    )
    expect(overview.aggregateCarPct).toBe(expectedCar)
    expect(overview.riskDistribution.find((d) => d.rating === 'Critical')?.institutionNames).toContain('Vanguard Regional Bank')
    expect(overview.concentrationTop4Pct).toBeGreaterThan(50)
  })

  it('anchors the systemic watchlist to the enforcement/thematic stories', async () => {
    const watchlist = await intelligenceService.systemicWatchlist()
    const sr1 = watchlist.find((s) => s.reference === 'SR-2026-001')!
    expect(sr1.id).toBe(SYSTEMIC_RISK_ID_BY_REF['SR-2026-001'])
    expect(sr1.relatedRefs).toContain('ENF-2026-002')
    const enfLink = sr1.sourceLinks.find((l) => l.ref === 'ENF-2026-002')
    expect(enfLink?.link).toBe(`/app/enforcement/${ENFORCEMENT_CASE_ID_BY_REF['ENF-2026-002']}`)
    const sr4 = watchlist.find((s) => s.reference === 'SR-2026-004')!
    expect(sr4.relatedRefs).toContain('DIR-2026-004')
    expect(sr4.relatedRefs).toContain('THC-2026-Q4')
    expect(sr4.description).toMatch(/fictional\/anonymised/i)

    const scenarios = await intelligenceService.scenarios()
    const mps1 = scenarios.find((s) => s.reference === 'MPS-2026-001')!
    expect(mps1.severity).toBe('Severe')
    expect(mps1.impacts.length).toBeGreaterThan(0)

    const cycle = await intelligenceService.thematicCycle()
    expect(cycle.reference).toBe('THC-2026-Q4')
    expect(cycle.themes).toEqual(['AML/CFT transaction monitoring', 'Cyber resilience & third-party risk'])
    expect(cycle.fictionalNotice).toMatch(/fictional and anonymised/i)
  })

  it('generates the Journey E step-6 draft intelligence report anchored to THC-2026-Q4', async () => {
    const created = await intelligenceService.generateIntelligenceReport(
      {
        title: 'Q4 2026 Thematic Intelligence Brief — AML & cyber resilience',
        theme: 'Q4 2026 thematic cycle',
        period: 'Q4 2026',
        thematicCycleRef: 'THC-2026-Q4',
        summary: 'Draft brief over the demo thematic anchors (fictional/anonymised).',
      },
      PRINCIPAL,
    )
    expect(created.status).toBe('Draft')
    expect(created.reference).toMatch(/^IR-\d{4}-\d{3}$/)
    expect(created.generationNote).toMatch(/SIMULATED/)
    const cycleLink = created.sourceLinks.find((l) => l.kind === 'thematic-cycle')
    expect(cycleLink?.ref).toBe('THC-2026-Q4')
    expect(created.sourceLinks.length).toBeGreaterThan(1)

    await expect(
      intelligenceService.generateIntelligenceReport(
        { title: 'Portal brief', theme: 'x', period: 'Q4 2026', summary: 'y' },
        INSTITUTION,
      ),
    ).rejects.toBeInstanceOf(DemoPermissionError)
  })
})

describe('§13.3 peer benchmarking', () => {
  it('computes PG-LARGE medians from the shared snapshots (Journey E step 3)', async () => {
    const comparison = await intelligenceService.benchmark('PG-LARGE', ['CAR', 'NPL', 'LCR'])
    expect(comparison).toBeDefined()
    expect(comparison!.periodLabel).toBe('Q3 2026')
    expect(comparison!.institutions.map((i) => i.suppressed)).toEqual([false, false, false, false])
    expect(comparison!.institutions.map((i) => i.displayName)).toContain('Meridian Commercial Bank')

    // Recompute the CAR median for the four PG-LARGE members by hand.
    const members = [INST_IDS.meridian, INST_IDS.northstar, INST_IDS.sentinel, INST_IDS.vanguard]
    const cars = FINANCIAL_SNAPSHOTS.filter((s) => s.periodLabel === 'Q3 2026' && members.includes(s.institutionId as (typeof members)[number]))
      .map((s) => s.capitalAdequacyPct)
      .sort((a, b) => a - b)
    const expectedMedian = Number(((cars[1] + cars[2]) / 2).toFixed(1))
    const carStats = comparison!.stats.find((s) => s.code === 'CAR')!
    expect(carStats.median).toBe(expectedMedian)
    expect(carStats.suppressed).toBe(false)
    expect(carStats.min).toBe(cars[0])
    expect(carStats.max).toBe(cars[3])
  })

  it('masks names and suppresses statistics for groups under three members (§13.3 confidentiality)', async () => {
    const comparison = await intelligenceService.benchmark('PG-COMM', ['CAR'])
    expect(comparison!.institutions).toHaveLength(1)
    expect(comparison!.institutions[0].suppressed).toBe(true)
    expect(comparison!.institutions[0].displayName).toContain('Institution A (masked)')
    expect(comparison!.stats[0].suppressed).toBe(true)
    expect(comparison!.confidentialityNote).toMatch(/fewer than three members/)
  })

  it('returns eight-period group-median trends', async () => {
    const comparison = await intelligenceService.benchmark('PG-ALL', ['CAR', 'LCR'])
    expect(comparison!.trend['CAR']).toHaveLength(8)
    expect(comparison!.trend['LCR'][7].periodLabel).toBe('Q3 2026')
  })
})

describe('§13.4 AI supervisory assistant (scripted, labelled, session-only)', () => {
  it('answers with the permanent Demo AI response label and simulated sources', async () => {
    const conversation = await intelligenceService.ask(
      { capability: 'explain-alert', prompt: 'Explain early warning alert EWA-2026-011 and what triggered it.', context: { institutionId: INST_IDS.northstar, period: 'Q4 2026', recordRef: 'EWA-2026-011' } },
      DEPUTY,
    )
    expect(conversation.sessionCreated).toBe(true)
    expect(conversation.messages).toHaveLength(2)
    const answer = conversation.messages[1]
    expect(answer.role).toBe('assistant')
    expect(answer.demoAiLabel).toBe('Demo AI response')
    expect(answer.disclaimer).toMatch(/NO real AI model/)
    expect(answer.content).toContain('EWA-2026-011')
    expect(answer.content).toContain('Northstar Merchant Bank')
    const alertSource = answer.sources!.find((s) => s.ref === 'EWA-2026-011')!
    expect(alertSource.link).toBe('/app/early-warnings?reference=EWA-2026-011')
    expect(alertSource.note).toMatch(/Simulated retrieval/)
    expect(conversation.examinationRef).toBeUndefined()
    expect(conversation.institutionId).toBe(INST_IDS.northstar)
  })

  it('produces a draft analysis for drafting capabilities and continues the conversation', async () => {
    const first = await intelligenceService.ask(
      { capability: 'draft-finding', prompt: 'Draft a five-Cs finding from EV-2026-110.', context: { recordRef: 'EV-2026-110' } },
      PRINCIPAL,
    )
    expect(first.messages[1].draftAnalysis).toMatch(/five Cs/)
    expect(first.examinationRef).toBeUndefined()

    const second = await intelligenceService.ask(
      { conversationId: first.id, capability: 'summarise-examination', prompt: 'Summarise EXM-2026-014.', context: { recordRef: 'EXM-2026-014' } },
      PRINCIPAL,
    )
    expect(second.id).toBe(first.id)
    expect(second.messages).toHaveLength(4)
    expect(second.messages[3].demoAiLabel).toBe('Demo AI response')
  })

  it('lists the seeded history with linked institution/examination (§13.4 history page)', async () => {
    const conversations = await intelligenceService.listConversations()
    expect(conversations.length).toBeGreaterThanOrEqual(AI_CONVERSATIONS.length)
    const seeded = conversations.find((c) => c.title.includes('Meridian AML examination'))!
    expect(seeded.userName).toBe('Amara Osei')
    expect(seeded.examinationRef).toBe('EXM-2026-014')
    expect(seeded.institutionId).toBe(INST_IDS.meridian)
    expect(seeded.messages[1].demoAiLabel).toBe('Demo AI response')
  })

  it('refuses institution roles and read-only supervisors', async () => {
    await expect(
      intelligenceService.ask({ capability: 'explain-alert', prompt: 'x', context: {} }, INSTITUTION),
    ).rejects.toBeInstanceOf(DemoPermissionError)
    await expect(
      intelligenceService.ask({ capability: 'explain-alert', prompt: 'x', context: {} }, READONLY),
    ).rejects.toBeInstanceOf(DemoPermissionError)
  })
})

describe('§17.4 demo-data reset', () => {
  it('restores the seeded intelligence world after mutations', async () => {
    await intelligenceService.buildReport(
      { typeCode: 'RPT-GOV', title: 'Throwaway', portfolio: 'All', period: 'Q4 2026', sectionKeys: ['exec'], dataScope: 'Portfolio-wide' },
      DEPUTY,
    )
    await intelligenceService.ask({ capability: 'explain-alert', prompt: 'session conversation', context: {} }, DEPUTY)
    await intelligenceService.generateIntelligenceReport({ title: 'session brief', theme: 't', period: 'Q4 2026', summary: 's' }, DEPUTY)

    resetAllDemoData()

    const reports = await intelligenceService.listReports({})
    expect(reports).toHaveLength(SUPERVISORY_REPORTS.length)
    const conversations = await intelligenceService.listConversations()
    expect(conversations).toHaveLength(AI_CONVERSATIONS.length)
    const irs = await intelligenceService.listIntelligenceReports()
    expect(irs).toHaveLength(INTELLIGENCE_REPORTS.length)
  })
})
