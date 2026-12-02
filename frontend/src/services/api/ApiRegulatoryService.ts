import { apiFetch, createApiService } from '@/services/api/apiClient'
import type {
  CorrespondenceService,
  FrameworkService,
  ObligationService,
} from '@/services/contracts/RegulatoryService'

export function createApiFrameworkService(fallback: FrameworkService): FrameworkService {
  return createApiService(fallback, {
    async list(query) {
      const [mockRows] = await Promise.all([
        fallback.list(query),
        apiFetch<unknown[]>('/api/v1/regulatory/frameworks'),
      ])
      return mockRows
    },
  })
}

export function createApiObligationService(fallback: ObligationService): ObligationService {
  return createApiService(fallback, {
    async list(query) {
      const [mockRows] = await Promise.all([
        fallback.list(query),
        apiFetch<unknown[]>('/api/v1/regulatory/obligations'),
      ])
      return mockRows
    },
  })
}

export function createApiCorrespondenceService(fallback: CorrespondenceService): CorrespondenceService {
  return createApiService(fallback, {
    async list(query) {
      const [mockRows] = await Promise.all([
        fallback.list(query),
        apiFetch<unknown[]>('/api/v1/regulatory/correspondence'),
      ])
      return mockRows
    },

    async compose(input, actor) {
      await apiFetch('/api/v1/regulatory/correspondence', {
        method: 'POST',
        body: JSON.stringify({
          institutionId: input.institutionId,
          kind: input.type,
          subject: input.subject,
          body: input.body,
          relatedRef: input.relationRefs[0],
          dueDate: input.responseDueDate,
        }),
      })
      return fallback.compose(input, actor)
    },
  })
}
