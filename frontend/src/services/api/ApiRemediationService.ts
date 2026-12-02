import { apiFetch, createApiService } from '@/services/api/apiClient'
import type { RemediationService } from '@/services/contracts/RemediationService'

export function createApiRemediationService(fallback: RemediationService): RemediationService {
  return createApiService(fallback, {
    async list(query) {
      const [mockRows] = await Promise.all([
        fallback.list(query),
        apiFetch<unknown[]>('/api/v1/remediation'),
      ])
      return mockRows
    },

    async addUpdate(id, text, progressPct, actor) {
      if (/^[0-9a-f-]{36}$/i.test(id)) {
        await apiFetch(`/api/v1/remediation/${id}/evidence`, {
          method: 'POST',
          body: JSON.stringify({ note: text, progressPct }),
        })
      }
      return fallback.addUpdate(id, text, progressPct, actor)
    },

    async decideClosure(id, closed, rationale, actor) {
      if (closed && /^[0-9a-f-]{36}$/i.test(id)) {
        await apiFetch(`/api/v1/remediation/${id}/close`, { method: 'POST' })
      }
      return fallback.decideClosure(id, closed, rationale, actor)
    },
  })
}
