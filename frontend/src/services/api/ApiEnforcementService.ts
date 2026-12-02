import { apiFetch, createApiService } from '@/services/api/apiClient'
import type { EnforcementService } from '@/services/contracts/EnforcementService'

export function createApiEnforcementService(fallback: EnforcementService): EnforcementService {
  return createApiService(fallback, {
    async listCases(query) {
      const [mockRows] = await Promise.all([
        fallback.listCases(query),
        apiFetch<unknown[]>('/api/v1/enforcement/cases'),
      ])
      return mockRows
    },

    async openCase(input, actor) {
      await apiFetch('/api/v1/enforcement/cases', {
        method: 'POST',
        body: JSON.stringify({
          institutionId: input.institutionId,
          title: input.title,
          severity: input.severity,
          summary: input.summary,
          linkedFindingRef: input.findingRefs[0],
        }),
      })
      return fallback.openCase(input, actor)
    },

    async listDirectives(query) {
      const [mockRows] = await Promise.all([
        fallback.listDirectives(query),
        apiFetch<unknown[]>('/api/v1/enforcement/directives'),
      ])
      return mockRows
    },

    async issueDirective(input, actor) {
      await apiFetch('/api/v1/enforcement/directives', {
        method: 'POST',
        body: JSON.stringify({
          institutionId: input.institutionId,
          title: input.title,
          directiveType: input.type,
          severity: 'High',
          summary: input.directiveText,
          citations: input.citations.join('; ') || 'BOFIA 2020',
          requiredActions: input.requiredActions.map((a) => a.label).join('; ') || input.directiveText,
          responseDeadline: input.responseDeadline,
        }),
      })
      return fallback.issueDirective(input, actor)
    },

    async respondDirective(idOrRef, input, actor) {
      if (/^[0-9a-f-]{36}$/i.test(idOrRef)) {
        await apiFetch(`/api/v1/enforcement/directives/${idOrRef}/respond`, {
          method: 'POST',
          body: JSON.stringify({ position: input.position ?? 'Accepted', statement: input.responseText }),
        })
      }
      return fallback.respondDirective(idOrRef, input, actor)
    },

    async listSanctions(query) {
      const [mockRows] = await Promise.all([
        fallback.listSanctions(query),
        apiFetch<unknown[]>('/api/v1/enforcement/sanctions'),
      ])
      return mockRows
    },

    async proposeSanction(input, actor) {
      await apiFetch('/api/v1/enforcement/sanctions', {
        method: 'POST',
        body: JSON.stringify({
          institutionId: input.institutionId,
          category: input.type,
          title: input.summary,
          amountNgn: Number(input.amountMM ?? 0) * 1_000_000,
          rationale: input.citations.join('; ') || input.summary,
        }),
      })
      return fallback.proposeSanction(input, actor)
    },

    async imposeSanction(idOrRef, actor) {
      if (/^[0-9a-f-]{36}$/i.test(idOrRef)) {
        await apiFetch(`/api/v1/enforcement/sanctions/${idOrRef}/impose`, { method: 'POST' })
      }
      return fallback.imposeSanction(idOrRef, actor)
    },
  })
}
