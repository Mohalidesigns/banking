import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { API_BASE_URL } from '@/services/api/apiClient'
import { ApiExaminationService } from '@/services/api/ApiExaminationService'
import { ApiFindingService } from '@/services/api/ApiFindingService'
import { ApiEvidenceService } from '@/services/api/ApiEvidenceService'
import { ApiRemediationService } from '@/services/api/ApiRemediationService'
import type { ActorContext } from '@/types/common'
import type { Institution } from '@/types/institution'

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

describe('6.3 Examination, Finding, Evidence, and Remediation API contracts', () => {
  const fetchMock = vi.fn<typeof fetch>()

  beforeEach(() => {
    fetchMock.mockReset()
    vi.stubGlobal('fetch', fetchMock)
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('ApiExaminationService lists, creates, and updates stage', async () => {
    const svc = new ApiExaminationService()
    const dto = {
      id: 'exm-1',
      reference: 'EXM-2026-1001',
      title: 'Credit Risk Targeted Review',
      institutionId: 'inst-1',
      institutionName: 'Meridian Bank',
      examType: 'Targeted',
      stage: 'Planning',
      status: 'Scheduled',
      leadExaminerName: 'Amara Osei',
      plannedStart: '2026-04-01',
      plannedEnd: '2026-04-30',
      scopeSummary: 'Review top 20 obligors.',
    }
    fetchMock
      .mockResolvedValueOnce(json(200, [dto]))
      .mockResolvedValueOnce(json(201, dto))
      .mockResolvedValueOnce(json(200, { ...dto, stage: 'Fieldwork', status: 'In Progress' }))

    const listed = await svc.list()
    expect(fetchMock.mock.calls[0][0]).toBe(`${API_BASE_URL}/api/v1/examinations`)
    expect(listed[0]).toMatchObject({ reference: 'EXM-2026-1001', status: 'Planned' })

    const created = await svc.create(
      {
        institution: { id: 'inst-1' } as Institution,
        title: 'Credit Risk Targeted Review',
        type: 'Targeted',
        riskPriority: 'High',
        reviewPeriodStart: '2025-01-01',
        reviewPeriodEnd: '2025-12-31',
        startDate: '2026-04-01',
        plannedEndDate: '2026-04-30',
        jurisdictionId: 'jur-1',
        department: 'Banking Supervision',
        objectives: 'Review top 20 obligors.',
        domains: ['Credit'],
        locations: ['HQ'],
        productLines: ['Corporate'],
        methodologyName: 'RBS',
        methodologyVersion: '1.0',
        team: [],
        programmeIds: [],
        submit: true,
      },
      actor,
    )
    expect(JSON.parse(String(fetchMock.mock.calls[1][1]?.body))).toEqual({
      title: 'Credit Risk Targeted Review',
      institutionId: 'inst-1',
      examType: 'Targeted',
      plannedStart: '2026-04-01',
      plannedEnd: '2026-04-30',
      scopeSummary: 'Review top 20 obligors.',
    })
    expect(created.id).toBe('exm-1')

    const started = await svc.startFieldwork('exm-1', actor)
    expect(fetchMock.mock.calls[2][0]).toBe(`${API_BASE_URL}/api/v1/examinations/exm-1/stage`)
    expect(started?.status).toBe('In Progress')
  })

  it('ApiFindingService raises and approves findings with fiveCsJson', async () => {
    const svc = new ApiFindingService()
    const dto = {
      id: 'fnd-1',
      reference: 'FND-2026-1001',
      examinationId: 'exm-1',
      examinationRef: 'EXM-2026-1001',
      institutionId: 'inst-1',
      title: 'Missing collateral valuations',
      institutionFacingSummary: 'Ten files lacked current valuations.',
      fiveCsJson: JSON.stringify({
        condition: 'Ten files lacked current valuations.',
        criteria: 'Credit Policy §4.2',
        cause: 'Manual tracking',
        consequence: 'Understated provisions',
        recommendation: 'Automate reminders',
      }),
      severity: 'High',
      domain: 'Credit',
      status: 'Under Review',
      raisedByName: 'Amara Osei',
      dueDate: '2026-06-30',
    }
    fetchMock
      .mockResolvedValueOnce(json(201, dto))
      .mockResolvedValueOnce(json(200, { ...dto, status: 'Approved' }))

    const raised = await svc.raise(
      {
        institutionId: 'inst-1',
        examinationId: 'exm-1',
        title: 'Missing collateral valuations',
        category: 'Credit',
        riskRating: 'High',
        fiveCs: {
          condition: 'Ten files lacked current valuations.',
          criteria: 'Credit Policy §4.2',
          cause: 'Manual tracking',
          consequence: 'Understated provisions',
          recommendation: 'Automate reminders',
        },
        severityRationale: 'Material',
        breachClassification: 'Breach',
        regulatoryReference: 'PRU §4.2',
        institutionOwnerName: 'CRO',
        institutionOwnerRole: 'CRO',
        crossDomainLinks: [],
        evidenceLinks: [],
        dueDate: '2026-06-30',
      },
      actor,
    )
    expect(fetchMock.mock.calls[0][0]).toBe(`${API_BASE_URL}/api/v1/findings`)
    expect(JSON.parse(String(fetchMock.mock.calls[0][1]?.body))).toMatchObject({
      examinationId: 'exm-1',
      institutionId: 'inst-1',
      severity: 'High',
      domain: 'Credit',
    })
    expect(raised.fiveCs.criteria).toBe('Credit Policy §4.2')

    const approved = await svc.approve('fnd-1', actor)
    expect(fetchMock.mock.calls[1][0]).toBe(`${API_BASE_URL}/api/v1/findings/fnd-1/approve`)
    expect(approved?.status).toBe('Confirmed')
  })

  it('ApiEvidenceService sends category+confidentiality for JSON and FormData for file uploads', async () => {
    const svc = new ApiEvidenceService()
    const dto = {
      id: 'ev-1',
      reference: 'EV-2026-1001',
      institutionId: 'inst-1',
      examinationId: 'exm-1',
      findingId: null,
      capId: null,
      title: 'Board Credit Committee Pack',
      category: 'Policy document',
      confidentiality: 'Confidential',
      reviewStatus: 'Pending Review',
      uploadedBy: 'Amara Osei',
      uploadedAt: '2026-04-05T10:00:00Z',
    }
    fetchMock.mockResolvedValueOnce(json(201, dto)).mockResolvedValueOnce(json(201, dto))

    const meta = await svc.upload(
      {
        title: 'Board Credit Committee Pack',
        fileName: 'pack.pdf',
        mimeType: 'application/pdf',
        sizeKb: 240,
        institutionId: 'inst-1',
        examinationId: 'exm-1',
        domainName: 'Credit',
        category: 'Policy document',
        confidentiality: 'Confidential',
        sourceDescription: 'Uploaded in exam',
      },
      actor,
    )
    expect(fetchMock.mock.calls[0][0]).toBe(`${API_BASE_URL}/api/v1/evidence`)
    expect(JSON.parse(String(fetchMock.mock.calls[0][1]?.body))).toEqual({
      institutionId: 'inst-1',
      examinationId: 'exm-1',
      findingId: null,
      title: 'Board Credit Committee Pack',
      category: 'Policy document',
      confidentiality: 'Confidential',
    })
    expect(meta.reference).toBe('EV-2026-1001')

    const file = new File(['pdf-bytes'], 'pack.pdf', { type: 'application/pdf' })
    await svc.upload(
      {
        title: 'Board Credit Committee Pack',
        fileName: 'pack.pdf',
        mimeType: 'application/pdf',
        sizeKb: 1,
        institutionId: 'inst-1',
        examinationId: 'exm-1',
        domainName: 'Credit',
        category: 'Policy document',
        confidentiality: 'Confidential',
        sourceDescription: 'Uploaded in exam',
        file,
      },
      actor,
    )
    expect(fetchMock.mock.calls[1][0]).toBe(`${API_BASE_URL}/api/v1/evidence/upload`)
    expect(fetchMock.mock.calls[1][1]?.body).toBeInstanceOf(FormData)
  })

  it('ApiRemediationService submits updates and closes CAPs', async () => {
    const svc = new ApiRemediationService()
    const dto = {
      id: 'cap-1',
      reference: 'CAP-2026-1001',
      findingId: 'fnd-1',
      findingRef: 'FND-2026-1001',
      institutionId: 'inst-1',
      institutionName: 'Meridian Bank',
      title: 'Remediate collateral valuation workflow',
      status: 'In Progress',
      progressPct: 80,
      dueDate: '2026-08-01',
      ownerName: 'Chief Risk Officer',
      evidenceNotes: 'Automated reminders deployed.',
      closedByName: null,
      closedAt: null,
    }
    fetchMock
      .mockResolvedValueOnce(json(200, dto))
      .mockResolvedValueOnce(json(200, { ...dto, status: 'Closed', progressPct: 100, closedByName: 'Director Adeyemi' }))

    const updated = await svc.addUpdate('cap-1', 'Automated reminders deployed.', 80, actor)
    expect(fetchMock.mock.calls[0][0]).toBe(`${API_BASE_URL}/api/v1/remediation/cap-1/evidence`)
    expect(updated?.progressPct).toBe(80)

    const closed = await svc.decideClosure('cap-1', true, 'Verified', actor)
    expect(fetchMock.mock.calls[1][0]).toBe(`${API_BASE_URL}/api/v1/remediation/cap-1/close`)
    expect(closed?.status).toBe('Closed')
    expect(closed?.closure?.decidedByName).toBe('Director Adeyemi')
  })
})
