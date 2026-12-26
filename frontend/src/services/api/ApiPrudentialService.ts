import { z } from 'zod'
import { apiFetch } from '@/services/api/apiClient'
import type {
  IndicatorCatalogueService,
  StressTestingService,
} from '@/services/contracts/PrudentialService'
import type { ActorContext } from '@/types/common'
import type {
  CreateStressRunInput,
  IndicatorDetail,
  IndicatorFrequency,
  PrudentialIndicatorDefinition,
  PrudentialPeriodQuery,
  StressRun,
  StressRunStatus,
  StressScenario,
  StressVerdict,
  UpdateIndicatorThresholdsInput,
} from '@/types/prudential'

const PrudentialIndicatorDtoSchema = z.object({
  id: z.string(),
  code: z.string(),
  name: z.string(),
  unit: z.string(),
  frequency: z.string(),
  formula: z.string().nullable().optional(),
  amberThreshold: z.number().nullable().optional(),
  redThreshold: z.number().nullable().optional(),
  ruleVersion: z.string().nullable().optional(),
  updatedAt: z.string().nullable().optional(),
})

type PrudentialIndicatorDto = z.infer<typeof PrudentialIndicatorDtoSchema>

const StressTestRunDtoSchema = z.object({
  id: z.string(),
  createdAt: z.string().nullable().optional(),
  updatedAt: z.string().nullable().optional(),
  reference: z.string(),
  scenarioName: z.string(),
  institutionId: z.string(),
  institutionName: z.string().nullable().optional(),
  status: z.string(),
  baselineCar: z.number(),
  stressedCar: z.number(),
  baselineLcr: z.number(),
  stressedLcr: z.number(),
  runByName: z.string().nullable().optional(),
  reviewedByName: z.string().nullable().optional(),
})

type StressTestRunDto = z.infer<typeof StressTestRunDtoSchema>

function normalizeUnit(unit: string): '%' | 'x' | 'MRD m' {
  if (unit === '%' || unit === 'x' || unit === 'MRD m') return unit
  return '%'
}

function normalizeFrequency(freq: string): IndicatorFrequency {
  return freq === 'Quarterly' ? 'Quarterly' : 'Monthly'
}

function normalizeStressStatus(status: string): StressRunStatus {
  if (status === 'Draft' || status === 'Submitted' || status === 'Approved' || status === 'Rejected') {
    return status
  }
  if (status === 'In Review') return 'Submitted'
  return 'Submitted'
}

function verdictFor(stressedCar: number, stressedLcr: number): StressVerdict {
  if (stressedCar < 10.0 || stressedLcr < 100.0) return 'Breach'
  if (stressedCar < 12.5 || stressedLcr < 110.0) return 'Pass — buffer depleted'
  return 'Pass'
}

export function mapPrudentialIndicatorDto(raw: unknown): PrudentialIndicatorDefinition {
  const dto: PrudentialIndicatorDto = PrudentialIndicatorDtoSchema.parse(raw)
  const operator = dto.code.toUpperCase().includes('NPL') ? 'above' : 'below'
  const thresholds: PrudentialIndicatorDefinition['thresholds'] = []
  if (dto.amberThreshold !== null && dto.amberThreshold !== undefined) {
    thresholds.push({ severity: 'Amber', operator, value: dto.amberThreshold.toFixed(1) })
  }
  if (dto.redThreshold !== null && dto.redThreshold !== undefined) {
    thresholds.push({ severity: 'Red', operator, value: dto.redThreshold.toFixed(1) })
  }
  return {
    id: dto.id,
    code: dto.code,
    name: dto.name,
    definition: dto.formula ?? dto.name,
    formula: dto.formula ?? 'Configured on backend',
    unit: normalizeUnit(dto.unit),
    applicableInstitutionTypes: [],
    thresholds,
    severityNote: 'Configured backend thresholds.',
    frequency: normalizeFrequency(dto.frequency),
    effectiveFrom: dto.updatedAt?.slice(0, 10) ?? new Date().toISOString().slice(0, 10),
    sourceReturnFields: [],
    validationRules: [],
    ruleVersion: dto.ruleVersion ?? 'v1.0',
  }
}

export function mapStressTestRunDto(raw: unknown): StressRun {
  const dto: StressTestRunDto = StressTestRunDtoSchema.parse(raw)
  const carDelta = dto.stressedCar - dto.baselineCar
  return {
    id: dto.id,
    reference: dto.reference,
    scenarioId: dto.scenarioName,
    scenarioReference: dto.reference,
    scenarioName: dto.scenarioName,
    runAt: dto.createdAt ?? new Date().toISOString(),
    runByName: dto.runByName ?? 'Prudential Analyst',
    status: normalizeStressStatus(dto.status),
    reviewerName: dto.reviewedByName ?? undefined,
    reviewedAt: dto.reviewedByName ? (dto.updatedAt ?? undefined) : undefined,
    results: [
      {
        institutionId: dto.institutionId,
        institutionName: dto.institutionName ?? dto.institutionId,
        carBaselinePct: dto.baselineCar.toFixed(1),
        carStressedPct: dto.stressedCar.toFixed(1),
        carDeltaPct: `${carDelta >= 0 ? '+' : ''}${carDelta.toFixed(1)}`,
        lcrBaselinePct: dto.baselineLcr.toFixed(1),
        lcrStressedPct: dto.stressedLcr.toFixed(1),
        nplBaselinePct: '0.0',
        nplStressedPct: '0.0',
        capitalImpactMM: '0.0',
        verdict: verdictFor(dto.stressedCar, dto.stressedLcr),
      },
    ],
    sensitivity: [],
  }
}

export class ApiStressTestingService implements StressTestingService {
  async listScenarios(): Promise<StressScenario[]> {
    // Scenarios are derived from distinct scenario names in runs until a dedicated scenario library endpoint is added.
    const runs = await this.listRuns()
    const seen = new Map<string, StressScenario>()
    for (const r of runs) {
      if (!seen.has(r.scenarioName)) {
        seen.set(r.scenarioName, {
          id: r.scenarioName,
          reference: r.scenarioReference,
          name: r.scenarioName,
          severity: 'Adverse',
          description: `Live stress scenario: ${r.scenarioName}`,
          horizonQuarters: 4,
          assumptions: [],
          createdByName: r.runByName,
          createdAt: r.runAt,
          status: 'Published',
          illustrativeNote: 'Live backend stress-test run.',
        })
      }
    }
    return Array.from(seen.values())
  }

  async getScenario(id: string): Promise<StressScenario | undefined> {
    const scenarios = await this.listScenarios()
    return scenarios.find((s) => s.id === id)
  }

  async listRuns(): Promise<StressRun[]> {
    const raw = await apiFetch<unknown[]>('/api/v1/prudential/stress-tests')
    return raw.map(mapStressTestRunDto)
  }

  async getRun(id: string): Promise<StressRun | undefined> {
    const runs = await this.listRuns()
    return runs.find((r) => r.id === id)
  }

  async createRun(
    input: CreateStressRunInput & {
      baselineCar?: number
      stressedCar?: number
      baselineLcr?: number
      stressedLcr?: number
    },
    _actor: ActorContext,
  ): Promise<StressRun | undefined> {
    const institutionId = input.institutionIds[0]
    if (!institutionId) {
      throw new Error('At least one institution must be selected to run a stress test.')
    }
    if (
      input.baselineCar === undefined ||
      input.stressedCar === undefined ||
      input.baselineLcr === undefined ||
      input.stressedLcr === undefined
    ) {
      throw new Error('Baseline and stressed CAR/LCR figures are required by the live stress-test API.')
    }
    const raw = await apiFetch<unknown>('/api/v1/prudential/stress-tests', {
      method: 'POST',
      body: JSON.stringify({
        scenarioName: input.scenarioId,
        institutionId,
        baselineCar: input.baselineCar,
        stressedCar: input.stressedCar,
        baselineLcr: input.baselineLcr,
        stressedLcr: input.stressedLcr,
      }),
    })
    return mapStressTestRunDto(raw)
  }

  async submitRun(_id: string, _actor: ActorContext): Promise<StressRun | undefined> {
    throw new Error('Stress test runs enter In Review automatically on creation in the live API.')
  }

  async reviewRun(
    id: string,
    decision: 'Approved' | 'Rejected',
    _note: string,
    _actor: ActorContext,
  ): Promise<StressRun | undefined> {
    const raw = await apiFetch<unknown>(
      `/api/v1/prudential/stress-tests/${encodeURIComponent(id)}/review`,
      {
        method: 'POST',
        body: JSON.stringify({ decision }),
      },
    )
    return mapStressTestRunDto(raw)
  }
}

export class ApiIndicatorCatalogueService implements IndicatorCatalogueService {
  async listDefinitions(): Promise<PrudentialIndicatorDefinition[]> {
    const raw = await apiFetch<unknown[]>('/api/v1/prudential/indicators')
    return raw.map(mapPrudentialIndicatorDto)
  }

  async detail(codeOrId: string, _query?: PrudentialPeriodQuery): Promise<IndicatorDetail | undefined> {
    const defs = await this.listDefinitions()
    const definition = defs.find((d) => d.id === codeOrId || d.code === codeOrId)
    if (!definition) return undefined
    return {
      definition,
      history: [],
      thresholdHistory: [
        {
          version: definition.ruleVersion,
          effectiveFrom: definition.effectiveFrom,
          change: 'Current active threshold rule',
          approvedByName: 'Prudential Supervision',
        },
      ],
      readings: [],
    }
  }

  async updateThresholds(
    id: string,
    input: UpdateIndicatorThresholdsInput,
    _actor: ActorContext,
  ): Promise<PrudentialIndicatorDefinition | undefined> {
    const amber = input.thresholds.find((t) => t.severity === 'Amber')
    const red = input.thresholds.find((t) => t.severity === 'Red')
    if (!amber || !red) {
      throw new Error('Both Amber and Red threshold values are required.')
    }
    const raw = await apiFetch<unknown>(
      `/api/v1/prudential/indicators/${encodeURIComponent(id)}/thresholds`,
      {
        method: 'POST',
        body: JSON.stringify({
          amberThreshold: Number(amber.value),
          redThreshold: Number(red.value),
          ruleVersion: input.changeNote.trim() || `v${new Date().toISOString().slice(0, 10)}`,
        }),
      },
    )
    return mapPrudentialIndicatorDto(raw)
  }
}
