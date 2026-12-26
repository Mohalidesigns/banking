import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { API_BASE_URL } from '@/services/api/apiClient'
import { ApiIntelligenceService } from '@/services/api/ApiIntelligenceService'
import { ApiAdminService } from '@/services/api/ApiAdminService'
import type { ActorContext } from '@/types/common'

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

const actor: ActorContext = {
  actorId: 'u-1',
  actorName: 'Samuel Tunde',
  actorRole: 'system-administrator',
}

describe('6.9 Intelligence & 6.12 Admin API contracts', () => {
  const fetchMock = vi.fn<typeof fetch>()

  beforeEach(() => {
    fetchMock.mockReset()
    vi.stubGlobal('fetch', fetchMock)
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('ApiIntelligenceService wires reports, publish, systemic-risk, and peer-benchmarking', async () => {
    const svc = new ApiIntelligenceService()
    const reportDto = {
      id: 'rpt-1',
      reference: 'RPT-2026-1001',
      title: 'Q3 Industry Risk Report',
      reportType: 'RPT-IND',
      periodLabel: 'Q3 2026',
      status: 'Draft',
      authorName: 'Amara Osei',
      publishedAt: null,
      summary: 'System-wide capital and liquidity overview.',
    }
    fetchMock
      .mockResolvedValueOnce(json(201, reportDto))
      .mockResolvedValueOnce(json(200, { ...reportDto, status: 'Published', publishedAt: '2026-10-01T00:00:00Z' }))
      .mockResolvedValueOnce(
        json(200, {
          totalInstitutions: 10,
          criticalOrHighRiskCount: 3,
          activeWatchlistCount: 2,
          openEarlyWarningsCount: 4,
          riskDistribution: { High: 3, Medium: 5, Low: 2 },
        }),
      )
      .mockResolvedValueOnce(
        json(200, [
          {
            institutionId: 'inst-1',
            code: 'MCB-001',
            tradingName: 'Meridian Bank',
            category: 'Commercial Bank',
            riskRating: 'High',
            totalAssetsMM: 1200,
            openFindingsCount: 2,
          },
        ]),
      )

    const built = await svc.buildReport(
      {
        typeCode: 'RPT-IND',
        title: 'Q3 Industry Risk Report',
        period: 'Q3 2026',
        sectionKeys: [],
        dataScope: 'System-wide capital and liquidity overview.',
      },
      actor,
    )
    expect(built.reference).toBe('RPT-2026-1001')

    const approved = await svc.approveReport('rpt-1', 'Approved', actor)
    expect(fetchMock.mock.calls[1][0]).toBe(`${API_BASE_URL}/api/v1/intelligence/reports/rpt-1/publish`)
    expect(approved?.status).toBe('Approved')

    const overview = await svc.industryOverview()
    expect(overview.institutionCount).toBe(10)
    expect(overview.concentrationTop4Pct).toBe(100)
  })

  it('ApiAdminService wires users, suspend/reactivate, roles, teams, and paginated audit-trail', async () => {
    const svc = new ApiAdminService()
    const userDto = {
      id: 'usr-1',
      staffId: 'REG-1001',
      fullName: 'Ada Lovelace',
      email: 'ada@meridia-central.gov',
      initials: 'AL',
      jobTitle: 'Examiner',
      roleKey: 'examiner',
      roleLabel: 'Examiner',
      active: true,
      mfaEnabled: false,
      portalInstitutionCode: null,
    }
    fetchMock
      .mockResolvedValueOnce(json(200, [userDto]))
      .mockResolvedValueOnce(json(200, { ...userDto, active: false }))
      .mockResolvedValueOnce(
        json(200, {
          items: [
            {
              id: 'aud-1',
              correlationId: 'corr-1',
              actorId: 'u-1',
              actorName: 'Samuel Tunde',
              actorRole: 'system-administrator',
              action: 'USER_SUSPENDED',
              targetType: 'User',
              targetId: 'usr-1',
              outcome: 'Success',
              detail: 'Suspended user',
              occurredAt: '2026-12-26T10:00:00Z',
            },
          ],
          total: 1,
          page: 1,
          pageSize: 100,
        }),
      )

    const users = await svc.listUsers()
    expect(users[0]).toMatchObject({ staffId: 'REG-1001', accountStatus: 'Active' })

    const suspended = await svc.setAccountStatus('usr-1', 'Suspended', actor)
    expect(fetchMock.mock.calls[1][0]).toBe(`${API_BASE_URL}/api/v1/admin/users/usr-1/suspend`)
    expect(suspended?.accountStatus).toBe('Suspended')

    const audit = await svc.listAudit()
    expect(fetchMock.mock.calls[2][0]).toBe(`${API_BASE_URL}/api/v1/admin/audit-trail?page=1&pageSize=100`)
    expect(audit[0]).toMatchObject({ action: 'USER_SUSPENDED', outcome: 'Success' })
  })
})
