import { apiFetch, createApiService } from '@/services/api/apiClient'
import type { ExaminationService } from '@/services/contracts/ExaminationService'

export function createApiExaminationService(fallback: ExaminationService): ExaminationService {
  return createApiService(fallback, {
    async list(query) {
      const [mockRows] = await Promise.all([
        fallback.list(query),
        apiFetch<unknown[]>('/api/v1/examinations'),
      ])
      return mockRows
    },

    async create(input, actor) {
      await apiFetch('/api/v1/examinations', {
        method: 'POST',
        body: JSON.stringify({
          title: input.title,
          institutionId: input.institution.id,
          examType: input.type,
          plannedStart: input.startDate,
          plannedEnd: input.plannedEndDate,
          scopeSummary: input.objectives,
        }),
      })
      return fallback.create(input, actor)
    },

    async startFieldwork(id, actor) {
      if (/^[0-9a-f-]{36}$/i.test(id)) {
        await apiFetch(`/api/v1/examinations/${id}/stage`, {
          method: 'POST',
          body: JSON.stringify({ stage: 'Fieldwork', status: 'In Progress' }),
        })
      }
      return fallback.startFieldwork(id, actor)
    },

    async setStatus(id, status, actor, note) {
      if (/^[0-9a-f-]{36}$/i.test(id)) {
        await apiFetch(`/api/v1/examinations/${id}/stage`, {
          method: 'POST',
          body: JSON.stringify({ stage: status === 'Completed' ? 'Closure' : 'Fieldwork', status }),
        })
      }
      return fallback.setStatus(id, status, actor, note)
    },
  })
}
