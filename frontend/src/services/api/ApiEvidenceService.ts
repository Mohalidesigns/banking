import { apiFetch, createApiService } from '@/services/api/apiClient'
import type { EvidenceService } from '@/services/contracts/EvidenceService'

export function createApiEvidenceService(fallback: EvidenceService): EvidenceService {
  return createApiService(fallback, {
    async list(query) {
      const [mockRows] = await Promise.all([
        fallback.list(query),
        apiFetch<unknown[]>('/api/v1/evidence'),
      ])
      return mockRows
    },

    async upload(input, actor) {
      await apiFetch('/api/v1/evidence', {
        method: 'POST',
        body: JSON.stringify({
          title: input.title,
          institutionId: input.institutionId,
          examinationId: input.examinationId,
          findingId: input.findingId,
          fileName: input.fileName,
          handlingClass: input.confidentiality,
        }),
      })
      return fallback.upload(input, actor)
    },
  })
}
