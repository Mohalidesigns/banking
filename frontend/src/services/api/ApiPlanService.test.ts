import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { API_BASE_URL } from '@/services/api/apiClient'
import { ApiPlanService } from '@/services/api/ApiPlanService'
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

const sampleDto = {
  id: '44444444-4444-4444-4444-444444444444',
  reference: 'PLN-2026-1001',
  name: '2026 Annual Banking Supervision Plan',
  planYear: 2026,
  cycle: 'Annual',
  quarter: null,
  jurisdictionId: '55555555-5555-5555-5555-555555555555',
  leadName: 'Amara Osei',
  status: 'Draft',
  coverageNote: 'Covers Tier-1 commercial banks.',
  institutionIdsJson: '["inst-1","inst-2"]',
  activitiesJson: '[]',
  approvalTrailJson: '[]',
}

describe('ApiPlanService contract', () => {
  const fetchMock = vi.fn<typeof fetch>()
  const service = new ApiPlanService()

  beforeEach(() => {
    fetchMock.mockReset()
    vi.stubGlobal('fetch', fetchMock)
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('lists and maps plans from GET /api/v1/supervisory-plans', async () => {
    fetchMock.mockResolvedValueOnce(json(200, [sampleDto]))

    const plans = await service.list()
    expect(fetchMock.mock.calls[0][0]).toBe(`${API_BASE_URL}/api/v1/supervisory-plans`)
    expect(plans).toHaveLength(1)
    expect(plans[0]).toMatchObject({
      id: sampleDto.id,
      name: '2026 Annual Banking Supervision Plan',
      year: 2026,
      cycle: 'Annual',
      jurisdictionId: sampleDto.jurisdictionId,
      institutionIds: ['inst-1', 'inst-2'],
    })
  })

  it('sends the backend CreatePlanRequest shape on POST /api/v1/supervisory-plans', async () => {
    fetchMock.mockResolvedValueOnce(json(201, { ...sampleDto, status: 'Approved' }))

    const created = await service.create(
      {
        name: '2026 Annual Banking Supervision Plan',
        year: 2026,
        cycle: 'Annual',
        jurisdictionId: sampleDto.jurisdictionId,
        leadName: 'Amara Osei',
        institutionIds: ['inst-1'],
        coverageNote: 'Covers Tier-1 commercial banks.',
        activities: [],
        submit: true,
      },
      actor,
    )

    expect(fetchMock.mock.calls[0][0]).toBe(`${API_BASE_URL}/api/v1/supervisory-plans`)
    expect(fetchMock.mock.calls[0][1]?.method).toBe('POST')
    expect(JSON.parse(String(fetchMock.mock.calls[0][1]?.body))).toEqual({
      name: '2026 Annual Banking Supervision Plan',
      year: 2026,
      cycle: 'Annual',
      quarter: null,
      jurisdictionId: sampleDto.jurisdictionId,
      coverageNote: 'Covers Tier-1 commercial banks.',
      submit: true,
    })
    expect(created.status).toBe('Approved')
  })

  it('calls /submit and /approve endpoints', async () => {
    fetchMock
      .mockResolvedValueOnce(json(200, { ...sampleDto, status: 'Draft' }))
      .mockResolvedValueOnce(json(200, { ...sampleDto, status: 'Approved' }))

    await service.submitForApproval(sampleDto.id, actor)
    expect(fetchMock.mock.calls[0][0]).toBe(`${API_BASE_URL}/api/v1/supervisory-plans/${sampleDto.id}/submit`)
    expect(fetchMock.mock.calls[0][1]?.method).toBe('POST')

    const approved = await service.approve(sampleDto.id, actor)
    expect(fetchMock.mock.calls[1][0]).toBe(`${API_BASE_URL}/api/v1/supervisory-plans/${sampleDto.id}/approve`)
    expect(approved?.status).toBe('Approved')
  })
})
