import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { API_BASE_URL } from '@/services/api/apiClient'
import { ApiSpecialistService } from '@/services/api/ApiSpecialistService'
import { ApiEnforcementService } from '@/services/api/ApiEnforcementService'
import type { ActorContext } from '@/types/common'

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

const actor: ActorContext = {
  actorId: 'u-1',
  actorName: 'Amara Osei',
  actorRole: 'director-of-supervision',
}

describe('6.7 Specialist & 6.8 Enforcement API contracts', () => {
  const fetchMock = vi.fn<typeof fetch>()

  beforeEach(() => {
    fetchMock.mockReset()
    vi.stubGlobal('fetch', fetchMock)
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('ApiSpecialistService wires start, submit-review, issue-report, and complete', async () => {
    const svc = new ApiSpecialistService()
    const base = {
      id: 'sp-1',
      reference: 'CYBA-2026-1001',
      domain: 'cybersecurity',
      institutionId: 'inst-1',
      institutionName: 'Meridian Bank',
      title: 'Core Banking Cyber Resilience',
      status: 'Planned',
      leadSpecialistName: 'Kwame Mensah',
      riskRating: 'High',
      checklistSummary: 'IAM and SOC coverage',
      reportDraft: null,
    }
    fetchMock
      .mockResolvedValueOnce(json(200, { ...base, status: 'In Progress' }))
      .mockResolvedValueOnce(json(200, { ...base, status: 'In Review', reportDraft: 'Draft summary' }))
      .mockResolvedValueOnce(json(200, { ...base, status: 'Report Issued', reportDraft: 'Draft summary' }))
      .mockResolvedValueOnce(json(200, { ...base, status: 'Completed', reportDraft: 'Draft summary' }))

    const started = await svc.start('sp-1', actor)
    expect(fetchMock.mock.calls[0][0]).toBe(`${API_BASE_URL}/api/v1/specialist/assessments/sp-1/start`)
    expect(started?.status).toBe('In Progress')

    const reviewed = await svc.submitForReview('sp-1', actor)
    expect(fetchMock.mock.calls[1][0]).toBe(`${API_BASE_URL}/api/v1/specialist/assessments/sp-1/submit-review`)
    expect(reviewed?.status).toBe('In Review')

    const issued = await svc.issueReport('sp-1', actor)
    expect(fetchMock.mock.calls[2][0]).toBe(`${API_BASE_URL}/api/v1/specialist/assessments/sp-1/issue-report`)
    expect(issued?.assessment.report.status).toBe('Issued (demo)')

    const completed = await svc.completeAssessment('sp-1', 'Satisfactory', 4, actor)
    expect(fetchMock.mock.calls[3][0]).toBe(`${API_BASE_URL}/api/v1/specialist/assessments/sp-1/complete`)
    expect(completed?.assessment.status).toBe('Completed')
  })

  it('ApiEnforcementService wires case status, directives, and sanction impose/appeal/lift', async () => {
    const svc = new ApiEnforcementService()
    fetchMock
      .mockResolvedValueOnce(
        json(200, {
          id: 'enf-1',
          reference: 'ENF-2026-1001',
          institutionId: 'inst-1',
          title: 'Liquidity Breach Case',
          severity: 'Critical',
          status: 'Closed',
          leadOfficerName: 'Tunde Bakare',
          summary: 'Resolved',
        }),
      )
      .mockResolvedValueOnce(
        json(201, {
          id: 'dir-1',
          reference: 'DIR-2026-1001',
          institutionId: 'inst-1',
          title: 'Capital Restoration Directive',
          directiveType: 'Capital Restoration',
          status: 'Draft',
          severity: 'Critical',
          summary: 'Restore CAR to 15%',
          citations: 'MBA/PRU/2024',
          requiredActions: 'Submit plan',
        }),
      )
      .mockResolvedValueOnce(
        json(200, {
          id: 'san-1',
          reference: 'SAN-2026-1001',
          institutionId: 'inst-1',
          category: 'Monetary Penalty',
          title: 'Late Return Penalty',
          amountNgn: 5_000_000,
          status: 'Imposed',
          rationale: 'Late filing',
        }),
      )
      .mockResolvedValueOnce(
        json(200, {
          id: 'san-1',
          reference: 'SAN-2026-1001',
          institutionId: 'inst-1',
          category: 'Monetary Penalty',
          title: 'Late Return Penalty',
          amountNgn: 5_000_000,
          status: 'Appealed',
          rationale: 'Late filing',
          appealNote: 'System outage',
        }),
      )
      .mockResolvedValueOnce(
        json(200, {
          id: 'san-1',
          reference: 'SAN-2026-1001',
          institutionId: 'inst-1',
          category: 'Monetary Penalty',
          title: 'Late Return Penalty',
          amountNgn: 5_000_000,
          status: 'Lifted',
          rationale: 'Late filing',
        }),
      )

    const closed = await svc.closeCase('enf-1', true, 'Done', actor)
    expect(fetchMock.mock.calls[0][0]).toBe(`${API_BASE_URL}/api/v1/enforcement/cases/enf-1/status`)
    expect(closed?.status).toBe('Closed')

    const dir = await svc.issueDirective(
      {
        institutionId: 'inst-1',
        title: 'Capital Restoration Directive',
        type: 'Capital Restoration',
        findingRefs: [],
        capRefs: [],
        citations: ['MBA/PRU/2024'],
        responseDeadline: '2026-07-01',
        directiveText: 'Restore CAR to 15%',
        requiredActions: [{ label: 'Submit plan', deadline: '2026-06-01' }],
      },
      actor,
    )
    expect(JSON.parse(String(fetchMock.mock.calls[1][1]?.body)).severity).toBe('Critical')
    expect(dir.reference).toBe('DIR-2026-1001')

    const imposed = await svc.imposeSanction('san-1', actor)
    expect(imposed?.status).toBe('Imposed')
    const appealed = await svc.recordSanctionAppeal('san-1', 'System outage', actor)
    expect(appealed?.status).toBe('Under Appeal')
    const lifted = await svc.liftSanction('san-1', 'Mitigated', actor)
    expect(lifted?.status).toBe('Lifted')
  })
})
