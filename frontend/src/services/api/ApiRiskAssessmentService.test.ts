import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { API_BASE_URL } from '@/services/api/apiClient'
import { ApiRiskAssessmentService } from '@/services/api/ApiRiskAssessmentService'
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
  actorRole: 'principal-examiner',
}

const sampleDto = {
  id: '11111111-1111-1111-1111-111111111111',
  reference: 'RA-2026-1001',
  institutionId: '22222222-2222-2222-2222-222222222222',
  institutionName: 'Meridian Commercial Bank',
  assessmentYear: 2026,
  periodStart: '2026-01-01',
  periodEnd: '2026-06-30',
  methodologyId: '33333333-3333-3333-3333-333333333333',
  methodologyName: 'Atheris RBS v2',
  status: 'In Review',
  inherentScore: 3.6,
  controlScore: 2.8,
  compositeScore: 3.46,
  overallRisk: 'High',
  supervisoryIntensity: 'Intensive',
  assessedByName: 'Amara Osei',
  reviewerName: 'Director Adeyemi',
  dueDate: '2026-07-15',
  supervisoryJudgement: 'Elevated credit concentration.',
  categoryScoresJson: null,
  approvalTrailJson: null,
}

describe('ApiRiskAssessmentService contract', () => {
  const fetchMock = vi.fn<typeof fetch>()
  const service = new ApiRiskAssessmentService()

  beforeEach(() => {
    fetchMock.mockReset()
    vi.stubGlobal('fetch', fetchMock)
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('lists and maps assessments from GET /api/v1/risk-assessments', async () => {
    fetchMock.mockResolvedValueOnce(json(200, [sampleDto]))

    const rows = await service.list({ institutionId: sampleDto.institutionId, status: 'In Review' })

    expect(fetchMock.mock.calls[0][0]).toBe(
      `${API_BASE_URL}/api/v1/risk-assessments?institutionId=${sampleDto.institutionId}&status=In+Review`,
    )
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({
      id: sampleDto.id,
      reference: 'RA-2026-1001',
      year: 2026,
      overallRisk: 'High',
      recommendedIntensity: 'Intensive',
      periodStart: '2026-01-01',
      periodEnd: '2026-06-30',
    })
  })

  it('sends the backend CreateAssessmentRequest shape on POST /api/v1/risk-assessments', async () => {
    fetchMock.mockResolvedValueOnce(json(201, sampleDto))

    const created = await service.create(
      {
        institutionId: sampleDto.institutionId,
        year: 2026,
        periodStart: '2026-01-01',
        periodEnd: '2026-06-30',
        methodologyId: sampleDto.methodologyId,
        assessedByName: 'Amara Osei',
        dueDate: '2026-07-15',
        categoryScores: [
          { category: 'Credit Risk', inherent: 4, control: 3, residual: 3.6, evidenceRefs: [] },
          { category: 'Liquidity Risk', inherent: 3, control: 2, residual: 3.3, evidenceRefs: [] },
        ],
        supervisoryJudgement: 'Elevated credit concentration.',
        submit: true,
      },
      actor,
    )

    expect(fetchMock.mock.calls[0][0]).toBe(`${API_BASE_URL}/api/v1/risk-assessments`)
    expect(fetchMock.mock.calls[0][1]?.method).toBe('POST')
    expect(JSON.parse(String(fetchMock.mock.calls[0][1]?.body))).toEqual({
      institutionId: sampleDto.institutionId,
      year: 2026,
      periodStart: '2026-01-01',
      periodEnd: '2026-06-30',
      methodologyId: sampleDto.methodologyId,
      dueDate: '2026-07-15',
      inherentScore: 3.5,
      controlScore: 2.5,
      supervisoryJudgement: 'Elevated credit concentration.',
      submit: true,
    })
    expect(created.reference).toBe('RA-2026-1001')
  })

  it('wires submit, approve, and return workflow transitions', async () => {
    fetchMock
      .mockResolvedValueOnce(json(200, { ...sampleDto, status: 'In Review' }))
      .mockResolvedValueOnce(json(200, { ...sampleDto, status: 'Completed' }))
      .mockResolvedValueOnce(json(200, { ...sampleDto, status: 'In Progress' }))

    const submitted = await service.submitForApproval(sampleDto.id, actor)
    expect(fetchMock.mock.calls[0][0]).toBe(`${API_BASE_URL}/api/v1/risk-assessments/${sampleDto.id}/submit`)
    expect(submitted?.status).toBe('In Review')

    const approved = await service.approve(sampleDto.id, actor, 'Looks solid')
    expect(fetchMock.mock.calls[1][0]).toBe(`${API_BASE_URL}/api/v1/risk-assessments/${sampleDto.id}/approve`)
    expect(JSON.parse(String(fetchMock.mock.calls[1][1]?.body))).toEqual({ comment: 'Looks solid' })
    expect(approved?.status).toBe('Completed')

    const returned = await service.returnAssessment(sampleDto.id, actor, 'Needs liquidity note')
    expect(fetchMock.mock.calls[2][0]).toBe(`${API_BASE_URL}/api/v1/risk-assessments/${sampleDto.id}/return`)
    expect(JSON.parse(String(fetchMock.mock.calls[2][1]?.body))).toEqual({ comment: 'Needs liquidity note' })
    expect(returned?.status).toBe('In Progress')
  })
})
