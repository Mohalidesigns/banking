import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { API_BASE_URL } from '@/services/api/apiClient'
import {
  ApiIndicatorCatalogueService,
  ApiStressTestingService,
} from '@/services/api/ApiPrudentialService'
import {
  ApiCorrespondenceService,
  ApiFrameworkService,
  ApiObligationService,
} from '@/services/api/ApiRegulatoryService'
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

describe('6.5 Prudential & 6.6 Regulatory API contracts', () => {
  const fetchMock = vi.fn<typeof fetch>()

  beforeEach(() => {
    fetchMock.mockReset()
    vi.stubGlobal('fetch', fetchMock)
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('ApiIndicatorCatalogueService lists and updates thresholds', async () => {
    const svc = new ApiIndicatorCatalogueService()
    const dto = {
      id: 'ind-1',
      code: 'LCR',
      name: 'Liquidity Coverage Ratio',
      unit: '%',
      frequency: 'Monthly',
      formula: 'HQLA / Net Outflows',
      amberThreshold: 110,
      redThreshold: 100,
      ruleVersion: 'v2026.1',
      updatedAt: '2026-04-01T00:00:00Z',
    }
    fetchMock
      .mockResolvedValueOnce(json(200, [dto]))
      .mockResolvedValueOnce(json(200, { ...dto, amberThreshold: 115, ruleVersion: 'v2026.2' }))

    const defs = await svc.listDefinitions()
    expect(defs[0]).toMatchObject({ code: 'LCR', ruleVersion: 'v2026.1' })

    const updated = await svc.updateThresholds(
      'ind-1',
      {
        thresholds: [
          { severity: 'Amber', operator: 'below', value: '115' },
          { severity: 'Red', operator: 'below', value: '100' },
        ],
        changeNote: 'v2026.2',
      },
      actor,
    )
    expect(fetchMock.mock.calls[1][0]).toBe(`${API_BASE_URL}/api/v1/prudential/indicators/ind-1/thresholds`)
    expect(JSON.parse(String(fetchMock.mock.calls[1][1]?.body))).toEqual({
      amberThreshold: 115,
      redThreshold: 100,
      ruleVersion: 'v2026.2',
    })
    expect(updated?.ruleVersion).toBe('v2026.2')
  })

  it('ApiStressTestingService requires explicit CAR/LCR inputs and reviews runs', async () => {
    const svc = new ApiStressTestingService()
    const dto = {
      id: 'run-1',
      reference: 'STR-2026-1001',
      scenarioName: 'Severe Macro',
      institutionId: 'inst-1',
      institutionName: 'Meridian Bank',
      status: 'In Review',
      baselineCar: 15.2,
      stressedCar: 11.4,
      baselineLcr: 130.0,
      stressedLcr: 102.0,
      runByName: 'Peter Okonjo',
      reviewedByName: null,
    }
    await expect(
      svc.createRun({ scenarioId: 'Severe Macro', institutionIds: ['inst-1'] }, actor),
    ).rejects.toThrow(/CAR\/LCR/i)

    fetchMock
      .mockResolvedValueOnce(json(201, dto))
      .mockResolvedValueOnce(json(200, { ...dto, status: 'Approved', reviewedByName: 'Amara Osei' }))

    const created = await svc.createRun(
      {
        scenarioId: 'Severe Macro',
        institutionIds: ['inst-1'],
        baselineCar: 15.2,
        stressedCar: 11.4,
        baselineLcr: 130.0,
        stressedLcr: 102.0,
      },
      actor,
    )
    expect(created?.reference).toBe('STR-2026-1001')

    const reviewed = await svc.reviewRun('run-1', 'Approved', 'Looks solid', actor)
    expect(fetchMock.mock.calls[1][0]).toBe(`${API_BASE_URL}/api/v1/prudential/stress-tests/run-1/review`)
    expect(reviewed?.status).toBe('Approved')
  })

  it('ApiFrameworkService, ApiObligationService, and ApiCorrespondenceService wire live endpoints', async () => {
    const fwSvc = new ApiFrameworkService()
    const obSvc = new ApiObligationService()
    const corSvc = new ApiCorrespondenceService()

    fetchMock
      .mockResolvedValueOnce(
        json(201, {
          id: 'fw-1',
          code: 'MBA/PRU/2026',
          title: 'Prudential Guidelines 2026',
          category: 'Prudential',
          authority: 'Central Bank',
          effectiveDate: '2026-01-01',
          status: 'Active',
          summary: 'Core standards',
        }),
      )
      .mockResolvedValueOnce(
        json(200, [
          {
            id: 'ob-1',
            reference: 'OBL-2026-1001',
            frameworkId: 'fw-1',
            frameworkCode: 'MBA/PRU/2026',
            title: 'Monthly CAR filing',
            frequency: 'Monthly',
            applicableCategories: 'Commercial Bank',
            complianceStatus: 'Compliant',
            ownerTeam: 'Prudential',
            nextDueDate: '2026-12-31',
          },
        ]),
      )
      .mockResolvedValueOnce(
        json(201, {
          id: 'cor-1',
          reference: 'COR-2026-1001',
          institutionId: 'inst-1',
          institutionName: 'Meridian Bank',
          direction: 'Outgoing',
          kind: 'Supervisory Letter',
          subject: 'Capital Buffer Notice',
          body: 'Maintain buffer.',
          status: 'Draft',
          relatedRef: 'EXM-2026-1001',
          dueDate: '2026-06-30',
          issuedByName: 'Amara Osei',
        }),
      )
      .mockResolvedValueOnce(
        json(200, {
          id: 'cor-1',
          reference: 'COR-2026-1001',
          institutionId: 'inst-1',
          institutionName: 'Meridian Bank',
          direction: 'Outgoing',
          kind: 'Supervisory Letter',
          subject: 'Capital Buffer Notice',
          body: 'Maintain buffer.',
          status: 'Issued',
          relatedRef: 'EXM-2026-1001',
          dueDate: '2026-06-30',
          issuedByName: 'Amara Osei',
        }),
      )
      .mockResolvedValueOnce(
        json(200, {
          id: 'cor-1',
          reference: 'COR-2026-1001',
          institutionId: 'inst-1',
          institutionName: 'Meridian Bank',
          direction: 'Outgoing',
          kind: 'Supervisory Letter',
          subject: 'Capital Buffer Notice',
          body: 'Maintain buffer.',
          status: 'Responded',
          relatedRef: 'EXM-2026-1001',
          dueDate: '2026-06-30',
          issuedByName: 'Amara Osei',
          responseText: 'Buffer plan submitted.',
          respondedAt: '2026-05-01T00:00:00Z',
        }),
      )

    const fw = await fwSvc.upload(
      {
        name: 'Prudential Guidelines 2026',
        code: 'MBA/PRU/2026',
        category: 'Prudential',
        issuingAuthority: 'Central Bank',
        version: '1.0',
        effectiveDate: '2026-01-01',
        description: 'Core standards',
        applicableCategories: [],
        documentName: 'pru.pdf',
        runAiExtraction: false,
      },
      actor,
    )
    expect(fw?.code).toBe('MBA/PRU/2026')

    const obs = await obSvc.list()
    expect(obs[0]).toMatchObject({ reference: 'OBL-2026-1001', overallStatus: 'Compliant' })

    const composed = await corSvc.compose(
      {
        institutionId: 'inst-1',
        type: 'Supervisory Letter',
        direction: 'Outgoing',
        subject: 'Capital Buffer Notice',
        body: 'Maintain buffer.',
        responseDueDate: '2026-06-30',
        relationRefs: ['EXM-2026-1001'],
        attachments: [],
      },
      actor,
    )
    expect(composed?.status).toBe('Draft')

    const issued = await corSvc.sendDemo('cor-1', actor)
    expect(fetchMock.mock.calls[3][0]).toBe(`${API_BASE_URL}/api/v1/regulatory/correspondence/cor-1/issue`)
    expect(issued?.status).toBe('Sent')

    const responded = await corSvc.logResponse('cor-1', 'Buffer plan submitted.', actor)
    expect(fetchMock.mock.calls[4][0]).toBe(`${API_BASE_URL}/api/v1/regulatory/correspondence/cor-1/respond`)
    expect(responded?.status).toBe('Closed')
  })
})
