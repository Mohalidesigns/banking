import { apiFetch, createApiService } from '@/services/api/apiClient'
import type { ReturnsService } from '@/services/contracts/ReturnsService'

export function createApiReturnsService(fallback: ReturnsService): ReturnsService {
  return createApiService(fallback, {
    async listSubmissions(query) {
      const [mockRows] = await Promise.all([
        fallback.listSubmissions(query),
        apiFetch<unknown[]>('/api/v1/returns'),
      ])
      return mockRows
    },

    async decide(id, decision, note, actor) {
      if (/^[0-9a-f-]{36}$/i.test(id)) {
        await apiFetch(`/api/v1/returns/${id}/review`, {
          method: 'POST',
          body: JSON.stringify({ decision, notes: note }),
        })
      }
      return fallback.decide(id, decision, note, actor)
    },
  })
}
