import { apiFetch, createApiService } from '@/services/api/apiClient'
import type { EarlyWarningService } from '@/services/contracts/SurveillanceService'

export function createApiEarlyWarningService(fallback: EarlyWarningService): EarlyWarningService {
  return createApiService(fallback, {
    async list(query) {
      const [mockRows] = await Promise.all([
        fallback.list(query),
        apiFetch<unknown[]>('/api/v1/early-warnings'),
      ])
      return mockRows
    },

    async acknowledge(id, actor) {
      if (/^[0-9a-f-]{36}$/i.test(id)) {
        await apiFetch(`/api/v1/early-warnings/${id}/acknowledge`, { method: 'POST' })
      }
      return fallback.acknowledge(id, actor)
    },

    async linkExamination(id, examination, actor) {
      if (/^[0-9a-f-]{36}$/i.test(id)) {
        await apiFetch(`/api/v1/early-warnings/${id}/convert-to-exam`, { method: 'POST' })
      }
      return fallback.linkExamination(id, examination, actor)
    },
  })
}
