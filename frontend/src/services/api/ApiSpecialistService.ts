import { apiFetch, createApiService } from '@/services/api/apiClient'
import type { SpecialistService } from '@/services/contracts/SpecialistService'

export function createApiSpecialistService(fallback: SpecialistService): SpecialistService {
  return createApiService(fallback, {
    async list(query = {}) {
      const qs = query.domain ? `?domain=${encodeURIComponent(query.domain)}` : ''
      const [mockRows] = await Promise.all([
        fallback.list(query),
        apiFetch<unknown[]>(`/api/v1/specialist/assessments${qs}`),
      ])
      return mockRows
    },

    async start(id, actor) {
      if (/^[0-9a-f-]{36}$/i.test(id)) {
        await apiFetch(`/api/v1/specialist/assessments/${id}/start`, { method: 'POST' })
      }
      return fallback.start(id, actor)
    },
  })
}
