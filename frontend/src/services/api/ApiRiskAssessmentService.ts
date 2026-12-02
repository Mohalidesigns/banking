import { apiFetch, createApiService } from '@/services/api/apiClient'
import type { RiskAssessmentService } from '@/services/contracts/RiskAssessmentService'

export function createApiRiskAssessmentService(fallback: RiskAssessmentService): RiskAssessmentService {
  return createApiService(fallback, {
    async list(query) {
      const [mockRows] = await Promise.all([
        fallback.list(query),
        apiFetch<unknown[]>('/api/v1/risk-assessments'),
      ])
      return mockRows
    },

    async create(input, actor) {
      await apiFetch('/api/v1/risk-assessments', {
        method: 'POST',
        body: JSON.stringify({
          institutionId: input.institutionId,
          methodologyName: 'Atheris RBS Framework',
          assessmentYear: input.year,
          compositeScore: 2.5,
          riskRating: 'Medium',
          supervisoryIntensity: 'Standard',
          dueDate: input.dueDate,
          supervisoryJudgement: input.supervisoryJudgement,
          submit: input.submit,
        }),
      })
      return fallback.create(input, actor)
    },

    async submitForApproval(id, actor) {
      if (/^[0-9a-f-]{36}$/i.test(id)) {
        await apiFetch(`/api/v1/risk-assessments/${id}/submit`, { method: 'POST' })
      }
      return fallback.submitForApproval(id, actor)
    },

    async approve(id, actor, comment) {
      if (/^[0-9a-f-]{36}$/i.test(id)) {
        await apiFetch(`/api/v1/risk-assessments/${id}/approve`, { method: 'POST' })
      }
      return fallback.approve(id, actor, comment)
    },

    async returnAssessment(id, actor, comment) {
      if (/^[0-9a-f-]{36}$/i.test(id)) {
        await apiFetch(`/api/v1/risk-assessments/${id}/return`, {
          method: 'POST',
          body: JSON.stringify({ comment }),
        })
      }
      return fallback.returnAssessment(id, actor, comment)
    },
  })
}
