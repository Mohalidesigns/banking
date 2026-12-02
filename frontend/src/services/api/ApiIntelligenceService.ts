import { apiFetch, createApiService } from '@/services/api/apiClient'
import type { IntelligenceService } from '@/services/contracts/IntelligenceService'

export function createApiIntelligenceService(fallback: IntelligenceService): IntelligenceService {
  return createApiService(fallback, {
    async listReports(query) {
      const [mockRows] = await Promise.all([
        fallback.listReports(query),
        apiFetch<unknown[]>('/api/v1/intelligence/reports'),
      ])
      return mockRows
    },

    async buildReport(input, actor) {
      await apiFetch('/api/v1/intelligence/reports', {
        method: 'POST',
        body: JSON.stringify({
          title: input.title,
          reportType: input.typeCode,
          periodLabel: input.period,
          summary: input.dataScope || input.title,
        }),
      })
      return fallback.buildReport(input, actor)
    },
  })
}
