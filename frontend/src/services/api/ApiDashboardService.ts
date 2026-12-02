import { apiFetch } from '@/services/api/apiClient'
import type {
  CommandCentreData,
  DashboardPeriod,
  DashboardService,
} from '@/services/contracts/DashboardService'
import { MockDashboardService } from '@/services/mock/MockDashboardService'
import type { RiskRating } from '@/types/common'

interface BackendDashboardSummary {
  totalInstitutions: number
  highOrCriticalRisk: number
  watchlistCount: number
  openFindings: number
  pendingWorkItems: number
  unreadNotifications: number
  riskDistribution: Record<string, number>
  portfolioByCategory: Record<string, number>
}

export class ApiDashboardService implements DashboardService {
  private readonly fallback = new MockDashboardService()

  async getCommandCentre(period: DashboardPeriod, jurisdictionId?: string): Promise<CommandCentreData> {
    const [base, live] = await Promise.all([
      this.fallback.getCommandCentre(period),
      apiFetch<BackendDashboardSummary>('/api/v1/dashboard/summary'),
    ])
    void jurisdictionId
    return {
      ...base,
      kpis: {
        ...base.kpis,
        supervisedInstitutions: live.totalInstitutions,
        highCriticalInstitutions: live.highOrCriticalRisk,
        outstandingActions: live.openFindings,
      },
      riskDistribution: (['Critical', 'High', 'Medium', 'Low'] as RiskRating[]).map((rating) => ({
        rating,
        count: live.riskDistribution[rating] ?? 0,
      })),
    }
  }

  async acknowledgeAlert(alertId: string, actorName: string): Promise<void> {
    await apiFetch(`/api/v1/early-warnings/${alertId}/acknowledge`, { method: 'POST' })
    void actorName
  }
}
