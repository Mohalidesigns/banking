import { apiFetch, createApiService } from '@/services/api/apiClient'
import type {
  IndicatorCatalogueService,
  StressTestingService,
} from '@/services/contracts/PrudentialService'

export function createApiStressTestingService(fallback: StressTestingService): StressTestingService {
  return createApiService(fallback, {
    async listRuns() {
      const [mockRows] = await Promise.all([
        fallback.listRuns(),
        apiFetch<unknown[]>('/api/v1/prudential/stress-tests'),
      ])
      return mockRows
    },

    async createRun(input, actor) {
      await apiFetch('/api/v1/prudential/stress-tests', {
        method: 'POST',
        body: JSON.stringify({
          scenarioName: input.scenarioId,
          institutionId: input.institutionIds[0],
          baselineCar: 14.0,
          stressedCar: 11.2,
          baselineLcr: 125.0,
          stressedLcr: 105.0,
        }),
      })
      return fallback.createRun(input, actor)
    },
  })
}

export function createApiIndicatorCatalogueService(
  fallback: IndicatorCatalogueService,
): IndicatorCatalogueService {
  return createApiService(fallback, {
    async listDefinitions() {
      const [mockRows] = await Promise.all([
        fallback.listDefinitions(),
        apiFetch<unknown[]>('/api/v1/prudential/indicators'),
      ])
      return mockRows
    },
  })
}
