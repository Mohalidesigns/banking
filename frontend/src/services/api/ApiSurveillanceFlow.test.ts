import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { API_BASE_URL } from '@/services/api/apiClient'
import { ApiReturnsService } from '@/services/api/ApiReturnsService'
import { ApiEarlyWarningService } from '@/services/api/ApiEarlyWarningService'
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
  actorRole: 'supervisory-team-lead',
}

describe('6.4 Returns and Early Warnings API contracts', () => {
  const fetchMock = vi.fn<typeof fetch>()

  beforeEach(() => {
    fetchMock.mockReset()
    vi.stubGlobal('fetch', fetchMock)
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('ApiReturnsService lists, derives dashboard KPIs, and reviews submissions', async () => {
    const svc = new ApiReturnsService()
    const dto = {
      id: 'ret-1',
      reference: 'SUB-2026-1001',
      returnCode: 'MPR-09',
      returnName: 'Monthly Prudential Return',
      institutionId: 'inst-1',
      institutionName: 'Meridian Commercial Bank',
      periodLabel: 'October 2026',
      dueDate: '2026-11-10',
      submittedAt: '2026-11-08T09:00:00Z',
      status: 'Submitted',
      reviewStatus: 'Awaiting Review',
      version: 1,
      validationStatus: 'Passed',
      fileName: 'mpr-09-oct.xlsx',
      reviewerNotes: null,
    }
    fetchMock
      .mockResolvedValueOnce(json(200, [dto]))
      .mockResolvedValueOnce(json(200, { ...dto, status: 'Accepted', reviewStatus: 'Accepted', reviewerNotes: 'Verified' }))

    const dash = await svc.dashboard()
    expect(fetchMock.mock.calls[0][0]).toBe(`${API_BASE_URL}/api/v1/returns`)
    expect(dash.kpis).toMatchObject({ expected: 1, received: 1, awaitingReview: 1 })
    expect(dash.byType[0]).toMatchObject({ returnCode: 'MPR-09', passed: 1 })

    const reviewed = await svc.decide('ret-1', 'Accepted', 'Verified', actor)
    expect(fetchMock.mock.calls[1][0]).toBe(`${API_BASE_URL}/api/v1/returns/ret-1/review`)
    expect(JSON.parse(String(fetchMock.mock.calls[1][1]?.body))).toEqual({
      decision: 'Accepted',
      notes: 'Verified',
    })
    expect(reviewed?.reviewStatus).toBe('Accepted')
  })

  it('ApiEarlyWarningService lists, acknowledges, and converts alerts to examinations', async () => {
    const svc = new ApiEarlyWarningService()
    const dto = {
      id: 'ewa-1',
      createdAt: '2026-11-09T08:00:00Z',
      reference: 'EWA-2026-1001',
      institutionId: 'inst-1',
      institutionName: 'Meridian Commercial Bank',
      sourceReturnRef: 'SUB-2026-1001',
      indicatorCode: 'LCR',
      severity: 'Critical',
      status: 'Open',
      title: 'LCR dropped to 94%',
      triggerSummary: 'Below 100% regulatory floor',
      assignedToName: 'Fatima Bello',
      linkedExamRef: null,
    }
    fetchMock
      .mockResolvedValueOnce(json(200, [dto]))
      .mockResolvedValueOnce(json(200, { ...dto, status: 'Acknowledged' }))
      .mockResolvedValueOnce(json(200, { ...dto, status: 'Escalated', linkedExamRef: 'EXM-2026-1055' }))

    const alerts = await svc.list()
    expect(fetchMock.mock.calls[0][0]).toBe(`${API_BASE_URL}/api/v1/early-warnings`)
    expect(alerts[0]).toMatchObject({ reference: 'EWA-2026-1001', severity: 'critical', indicator: 'LCR' })

    const acked = await svc.acknowledge('ewa-1', actor)
    expect(fetchMock.mock.calls[1][0]).toBe(`${API_BASE_URL}/api/v1/early-warnings/ewa-1/acknowledge`)
    expect(acked?.status).toBe('Acknowledged')

    const converted = await svc.linkExamination('ewa-1', { id: 'x', reference: 'x', status: 'Scheduled' }, actor)
    expect(fetchMock.mock.calls[2][0]).toBe(`${API_BASE_URL}/api/v1/early-warnings/ewa-1/convert-to-exam`)
    expect(converted?.linkedExamination?.reference).toBe('EXM-2026-1055')
  })
})
