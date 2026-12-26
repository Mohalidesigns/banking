import { z } from 'zod'
import { apiFetch, ApiRequestError } from '@/services/api/apiClient'
import type {
  CreateAssessmentInput,
  RiskAssessmentQuery,
  RiskAssessmentService,
} from '@/services/contracts/RiskAssessmentService'
import type { ActorContext, RiskRating } from '@/types/common'
import type {
  AssessmentApprovalEvent,
  AssessmentCategoryScore,
  AssessmentMethodology,
  RiskAssessmentDetail,
  RiskAssessmentStatus,
  SupervisoryIntensity,
} from '@/types/supervision'

const DEFAULT_CATEGORIES = [
  'Credit Risk',
  'Liquidity Risk',
  'Capital Adequacy',
  'Operational & IT Risk',
  'Governance & Internal Controls',
  'AML/CFT Compliance',
]

const RiskAssessmentDtoSchema = z.object({
  id: z.string(),
  createdAt: z.string().nullable().optional(),
  updatedAt: z.string().nullable().optional(),
  reference: z.string(),
  institutionId: z.string(),
  institutionName: z.string().nullable().optional(),
  assessmentYear: z.number(),
  periodStart: z.string().nullable().optional(),
  periodEnd: z.string().nullable().optional(),
  methodologyId: z.string().nullable().optional(),
  methodologyName: z.string().nullable().optional(),
  status: z.string(),
  inherentScore: z.number().nullable().optional(),
  controlScore: z.number().nullable().optional(),
  compositeScore: z.number().nullable().optional(),
  overallRisk: z.string().nullable().optional(),
  supervisoryIntensity: z.string().nullable().optional(),
  assessedByName: z.string().nullable().optional(),
  reviewerName: z.string().nullable().optional(),
  dueDate: z.string().nullable().optional(),
  supervisoryJudgement: z.string().nullable().optional(),
  categoryScoresJson: z.string().nullable().optional(),
  approvalTrailJson: z.string().nullable().optional(),
})

type RiskAssessmentDto = z.infer<typeof RiskAssessmentDtoSchema>

const RiskMethodologyDtoSchema = z.object({
  id: z.string(),
  code: z.string(),
  name: z.string(),
  version: z.string(),
  status: z.string(),
  scoringNote: z.string().nullable().optional(),
  createdAt: z.string().nullable().optional(),
})

type RiskMethodologyDto = z.infer<typeof RiskMethodologyDtoSchema>

const CategoryScoreSchema = z.object({
  category: z.string(),
  inherent: z.number(),
  control: z.number(),
  residual: z.number(),
  evidenceRefs: z.array(z.string()).default([]),
  narrative: z.string().optional(),
  overridden: z.boolean().optional(),
  overrideReason: z.string().optional(),
})

const ApprovalEventSchema = z.object({
  id: z.string(),
  at: z.string(),
  actorName: z.string(),
  action: z.enum(['Created', 'Submitted', 'Commented', 'Returned', 'Approved']),
  comment: z.string().optional(),
})

function safeParseJson<T>(raw: string | null | undefined, schema: z.ZodType<T>, fallback: T): T {
  if (!raw) return fallback
  try {
    const parsed = JSON.parse(raw) as unknown
    const result = schema.safeParse(parsed)
    return result.success ? result.data : fallback
  } catch {
    return fallback
  }
}

function normalizeStatus(status: string): RiskAssessmentStatus {
  if (
    status === 'Not Started' ||
    status === 'In Progress' ||
    status === 'In Review' ||
    status === 'Completed'
  ) {
    return status
  }
  if (status === 'Approved') return 'Completed'
  return 'In Progress'
}

function normalizeRisk(rating: string | null | undefined): RiskRating {
  if (rating === 'Low' || rating === 'Medium' || rating === 'High' || rating === 'Critical') {
    return rating
  }
  return 'Medium'
}

function normalizeIntensity(intensity: string | null | undefined, composite: number): SupervisoryIntensity {
  if (
    intensity === 'Routine' ||
    intensity === 'Enhanced' ||
    intensity === 'Intensive' ||
    intensity === 'Intervention'
  ) {
    return intensity
  }
  if (composite >= 4.2) return 'Intervention'
  if (composite >= 3.4) return 'Intensive'
  if (composite >= 2.4) return 'Enhanced'
  return 'Routine'
}

function computeResidualScore(inherent: number, control: number): number {
  return Math.round((inherent * 0.65 + (6 - control) * 0.35) * 10) / 10
}

function ratingFromScore(score: number): RiskRating {
  if (score >= 4.2) return 'Critical'
  if (score >= 3.4) return 'High'
  if (score >= 2.4) return 'Medium'
  return 'Low'
}

export function mapRiskAssessmentDto(raw: unknown): RiskAssessmentDetail {
  const dto: RiskAssessmentDto = RiskAssessmentDtoSchema.parse(raw)
  const composite = dto.compositeScore ?? 3.0
  const inherent = dto.inherentScore ?? 3.0
  const control = dto.controlScore ?? 3.0
  const categoryScores: AssessmentCategoryScore[] = safeParseJson(
    dto.categoryScoresJson,
    z.array(CategoryScoreSchema),
    [
      {
        category: 'Composite Assessment',
        inherent,
        control,
        residual: composite,
        evidenceRefs: [],
      },
    ],
  )
  const approvalTrail: AssessmentApprovalEvent[] = safeParseJson(
    dto.approvalTrailJson,
    z.array(ApprovalEventSchema),
    [],
  )
  const status = normalizeStatus(dto.status)
  const overallRisk = normalizeRisk(dto.overallRisk)

  return {
    id: dto.id,
    reference: dto.reference,
    institutionId: dto.institutionId,
    year: dto.assessmentYear,
    status,
    overallRisk,
    compositeScore: composite,
    assessedByName: dto.assessedByName ?? 'Supervisory Examiner',
    dueDate: dto.dueDate ?? dto.periodEnd ?? new Date().toISOString().slice(0, 10),
    completedDate: status === 'Completed' ? (dto.updatedAt?.slice(0, 10) ?? dto.dueDate ?? undefined) : undefined,
    dimensions: categoryScores.map((c) => ({
      name: c.category,
      intrinsic: c.inherent,
      control: c.control,
      rating: ratingFromScore(c.residual),
    })),
    methodologyId: dto.methodologyId ?? '',
    methodologyName: dto.methodologyName ?? 'Risk-Based Supervision Framework',
    methodologyVersion: 'v1.0',
    periodStart: dto.periodStart ?? `${dto.assessmentYear}-01-01`,
    periodEnd: dto.periodEnd ?? `${dto.assessmentYear}-12-31`,
    categoryScores,
    supervisoryJudgement: dto.supervisoryJudgement ?? '',
    recommendedIntensity: normalizeIntensity(dto.supervisoryIntensity, composite),
    reviewerName: dto.reviewerName ?? undefined,
    reviewComments: [],
    approvalTrail,
  }
}

export function mapRiskMethodologyDto(raw: unknown): AssessmentMethodology {
  const dto: RiskMethodologyDto = RiskMethodologyDtoSchema.parse(raw)
  const status: AssessmentMethodology['status'] =
    dto.status === 'Draft' || dto.status === 'Approved' || dto.status === 'Retired'
      ? dto.status
      : 'Approved'
  return {
    id: dto.id,
    name: dto.name,
    version: dto.version,
    status,
    description: `${dto.code} — ${dto.name}`,
    scoringNote:
      dto.scoringNote ??
      'Composite score combines inherent risk (65%) and inverse control effectiveness (35%).',
    categories: DEFAULT_CATEGORIES,
  }
}

function meanScore(values: number[], fallback: number): number {
  if (values.length === 0) return fallback
  const avg = values.reduce((sum, v) => sum + v, 0) / values.length
  return Math.round(avg * 100) / 100
}

export class ApiRiskAssessmentService implements RiskAssessmentService {
  async list(query: RiskAssessmentQuery = {}): Promise<RiskAssessmentDetail[]> {
    const params = new URLSearchParams()
    if (query.institutionId) params.set('institutionId', query.institutionId)
    if (query.status) params.set('status', query.status)
    const qs = params.toString()
    const raw = await apiFetch<unknown[]>(`/api/v1/risk-assessments${qs ? `?${qs}` : ''}`)
    let rows = raw.map(mapRiskAssessmentDto)
    if (query.year !== undefined) {
      rows = rows.filter((r) => r.year === query.year)
    }
    if (query.methodologyId) {
      rows = rows.filter((r) => r.methodologyId === query.methodologyId)
    }
    if (query.search?.trim()) {
      const needle = query.search.trim().toLowerCase()
      rows = rows.filter((r) =>
        `${r.reference} ${r.methodologyName} ${r.assessedByName} ${r.reviewerName ?? ''}`
          .toLowerCase()
          .includes(needle),
      )
    }
    return rows
  }

  async getById(id: string): Promise<RiskAssessmentDetail | undefined> {
    try {
      const raw = await apiFetch<unknown>(`/api/v1/risk-assessments/${encodeURIComponent(id)}`)
      return mapRiskAssessmentDto(raw)
    } catch (err) {
      if (err instanceof ApiRequestError && err.status === 404) return undefined
      throw err
    }
  }

  async methodologies(): Promise<AssessmentMethodology[]> {
    const raw = await apiFetch<unknown[]>('/api/v1/risk-assessments/methodologies')
    return raw.map(mapRiskMethodologyDto)
  }

  async approvedMethodologies(): Promise<AssessmentMethodology[]> {
    const all = await this.methodologies()
    return all.filter((m) => m.status === 'Approved')
  }

  computeResidual(inherent: number, control: number): number {
    return computeResidualScore(inherent, control)
  }

  intensityFor(composite: number): SupervisoryIntensity {
    return normalizeIntensity(null, composite)
  }

  async create(input: CreateAssessmentInput, _actor: ActorContext): Promise<RiskAssessmentDetail> {
    const inherentScore = meanScore(
      input.categoryScores.map((c) => c.inherent),
      3.0,
    )
    const controlScore = meanScore(
      input.categoryScores.map((c) => c.control),
      3.0,
    )
    const raw = await apiFetch<unknown>('/api/v1/risk-assessments', {
      method: 'POST',
      body: JSON.stringify({
        institutionId: input.institutionId,
        year: input.year,
        periodStart: input.periodStart,
        periodEnd: input.periodEnd,
        methodologyId: input.methodologyId,
        dueDate: input.dueDate,
        inherentScore,
        controlScore,
        supervisoryJudgement: input.supervisoryJudgement,
        submit: input.submit,
      }),
    })
    return mapRiskAssessmentDto(raw)
  }

  async updateScores(
    _id: string,
    _categoryScores: AssessmentCategoryScore[],
    _actor: ActorContext,
  ): Promise<RiskAssessmentDetail | undefined> {
    throw new Error('Updating risk assessment scores after creation is not yet supported by the live API.')
  }

  async setJudgement(
    _id: string,
    _judgement: string,
    _actor: ActorContext,
  ): Promise<RiskAssessmentDetail | undefined> {
    throw new Error('Updating supervisory judgement after creation is not yet supported by the live API.')
  }

  async applyOverride(
    _id: string,
    _category: string,
    _residual: number,
    _reason: string,
    _actor: ActorContext,
  ): Promise<RiskAssessmentDetail | undefined> {
    throw new Error('Applying category score overrides is not yet supported by the live API.')
  }

  async submitForApproval(id: string, _actor: ActorContext): Promise<RiskAssessmentDetail | undefined> {
    const raw = await apiFetch<unknown>(`/api/v1/risk-assessments/${encodeURIComponent(id)}/submit`, {
      method: 'POST',
    })
    return mapRiskAssessmentDto(raw)
  }

  async addReviewComment(
    _id: string,
    _text: string,
    _actor: ActorContext,
  ): Promise<RiskAssessmentDetail | undefined> {
    throw new Error('Standalone review comments are not yet supported by the live API.')
  }

  async approve(
    id: string,
    _actor: ActorContext,
    comment?: string,
  ): Promise<RiskAssessmentDetail | undefined> {
    const raw = await apiFetch<unknown>(`/api/v1/risk-assessments/${encodeURIComponent(id)}/approve`, {
      method: 'POST',
      body: JSON.stringify({ comment: comment ?? '' }),
    })
    return mapRiskAssessmentDto(raw)
  }

  async returnAssessment(
    id: string,
    _actor: ActorContext,
    comment: string,
  ): Promise<RiskAssessmentDetail | undefined> {
    const raw = await apiFetch<unknown>(`/api/v1/risk-assessments/${encodeURIComponent(id)}/return`, {
      method: 'POST',
      body: JSON.stringify({ comment }),
    })
    return mapRiskAssessmentDto(raw)
  }
}
