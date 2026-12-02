import { apiFetch, createApiService } from '@/services/api/apiClient'
import type { FindingService } from '@/services/contracts/FindingService'

export function createApiFindingService(fallback: FindingService): FindingService {
  return createApiService(fallback, {
    async list(query) {
      const [mockRows] = await Promise.all([
        fallback.list(query),
        apiFetch<unknown[]>('/api/v1/findings'),
      ])
      return mockRows
    },

    async raise(input, actor) {
      await apiFetch('/api/v1/findings', {
        method: 'POST',
        body: JSON.stringify({
          examinationId: input.examinationId,
          institutionId: input.institutionId,
          title: input.title,
          institutionFacingSummary: input.fiveCs.condition,
          severity: input.riskRating,
          domain: input.category,
          dueDate: input.dueDate,
        }),
      })
      return fallback.raise(input, actor)
    },

    async approve(id, actor, comment) {
      if (/^[0-9a-f-]{36}$/i.test(id)) {
        await apiFetch(`/api/v1/findings/${id}/approve`, { method: 'POST' })
      }
      return fallback.approve(id, actor, comment)
    },
  })
}
