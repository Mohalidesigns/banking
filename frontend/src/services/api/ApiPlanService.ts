import { apiFetch, createApiService } from '@/services/api/apiClient'
import type { PlanService } from '@/services/contracts/PlanService'

export function createApiPlanService(fallback: PlanService): PlanService {
  return createApiService(fallback, {
    async list() {
      const [mockRows] = await Promise.all([
        fallback.list(),
        apiFetch<unknown[]>('/api/v1/supervisory-plans'),
      ])
      return mockRows
    },

    async create(input, actor) {
      await apiFetch('/api/v1/supervisory-plans', {
        method: 'POST',
        body: JSON.stringify({
          title: input.name,
          cycleYear: input.year,
          department: input.coverageNote || 'Banking Supervision Department',
          plannedActivities: input.activities.length,
          notes: input.coverageNote,
        }),
      })
      return fallback.create(input, actor)
    },

    async approve(planId, actor, comment) {
      if (/^[0-9a-f-]{36}$/i.test(planId)) {
        await apiFetch(`/api/v1/supervisory-plans/${planId}/approve`, { method: 'POST' })
      }
      return fallback.approve(planId, actor, comment)
    },
  })
}
