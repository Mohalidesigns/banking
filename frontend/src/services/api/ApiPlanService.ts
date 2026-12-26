import { z } from 'zod'
import { apiFetch, ApiRequestError } from '@/services/api/apiClient'
import type { CreatePlanInput, PlanService } from '@/services/contracts/PlanService'
import type { ActorContext } from '@/types/common'
import type {
  PlanActivity,
  PlanActivityStatus,
  PlanApprovalEvent,
  PlanCycle,
  SupervisoryPlanDetail,
  SupervisoryPlanStatus,
} from '@/types/supervision'

const SupervisoryPlanDtoSchema = z.object({
  id: z.string(),
  createdAt: z.string().nullable().optional(),
  updatedAt: z.string().nullable().optional(),
  reference: z.string(),
  name: z.string(),
  planYear: z.number(),
  cycle: z.string(),
  quarter: z.string().nullable().optional(),
  jurisdictionId: z.string().nullable().optional(),
  leadName: z.string().nullable().optional(),
  status: z.string(),
  coverageNote: z.string().nullable().optional(),
  institutionIdsJson: z.string().nullable().optional(),
  activitiesJson: z.string().nullable().optional(),
  approvalTrailJson: z.string().nullable().optional(),
})

type SupervisoryPlanDto = z.infer<typeof SupervisoryPlanDtoSchema>

const PlanActivitySchema = z.object({
  id: z.string(),
  type: z.enum([
    'Comprehensive examination',
    'Targeted examination',
    'Thematic review',
    'Off-site review',
    'Follow-up visit',
    'Risk assessment',
    'Management meeting',
  ]),
  title: z.string(),
  institutionIds: z.array(z.string()).default([]),
  teamId: z.string().default(''),
  teamName: z.string().default('Banking Supervision'),
  effortDays: z.number().default(0),
  startDate: z.string(),
  endDate: z.string(),
  priority: z.enum(['Critical', 'High', 'Medium', 'Low']).default('Medium'),
  status: z.enum(['Planned', 'In Progress', 'Completed', 'Deferred', 'Cancelled']).default('Planned'),
  progressPct: z.number().default(0),
  examinationRef: z.string().optional(),
  deferralReason: z.string().optional(),
})

const PlanApprovalEventSchema = z.object({
  id: z.string(),
  at: z.string(),
  actorName: z.string(),
  action: z.enum(['Submitted', 'Approved', 'Returned', 'Amended']),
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

function normalizeCycle(cycle: string): PlanCycle {
  if (cycle === 'Annual' || cycle === 'Quarterly' || cycle === 'Event-Driven') return cycle
  return 'Annual'
}

function normalizeStatus(status: string): SupervisoryPlanStatus {
  if (
    status === 'Draft' ||
    status === 'Approved' ||
    status === 'In Execution' ||
    status === 'Completed'
  ) {
    return status
  }
  return 'Draft'
}

export function mapSupervisoryPlanDto(raw: unknown): SupervisoryPlanDetail {
  const dto: SupervisoryPlanDto = SupervisoryPlanDtoSchema.parse(raw)
  const institutionIds = safeParseJson(dto.institutionIdsJson, z.array(z.string()), [])
  const activities: PlanActivity[] = safeParseJson(dto.activitiesJson, z.array(PlanActivitySchema), [])
  const approvalHistory: PlanApprovalEvent[] = safeParseJson(
    dto.approvalTrailJson,
    z.array(PlanApprovalEventSchema),
    [],
  )
  const plannedActivities = activities.length
  const completedActivities = activities.filter((a) => a.status === 'Completed').length
  const executionPct =
    plannedActivities === 0 ? 0 : Math.round((completedActivities / plannedActivities) * 100)

  return {
    id: dto.id,
    year: dto.planYear,
    name: dto.name,
    jurisdictionId: dto.jurisdictionId ?? '',
    status: normalizeStatus(dto.status),
    plannedActivities,
    completedActivities,
    executionPct,
    leadName: dto.leadName ?? 'Supervisory Lead',
    institutionIds,
    cycle: normalizeCycle(dto.cycle),
    quarter: dto.quarter ?? undefined,
    activities,
    resourceAllocation: [],
    changes: [],
    approvalHistory,
    coverageNote: dto.coverageNote ?? '',
  }
}

export class ApiPlanService implements PlanService {
  async list(): Promise<SupervisoryPlanDetail[]> {
    const raw = await apiFetch<unknown[]>('/api/v1/supervisory-plans')
    return raw.map(mapSupervisoryPlanDto)
  }

  async getById(id: string): Promise<SupervisoryPlanDetail | undefined> {
    try {
      const raw = await apiFetch<unknown>(`/api/v1/supervisory-plans/${encodeURIComponent(id)}`)
      return mapSupervisoryPlanDto(raw)
    } catch (err) {
      if (err instanceof ApiRequestError && err.status === 404) return undefined
      throw err
    }
  }

  async create(input: CreatePlanInput, _actor: ActorContext): Promise<SupervisoryPlanDetail> {
    const raw = await apiFetch<unknown>('/api/v1/supervisory-plans', {
      method: 'POST',
      body: JSON.stringify({
        name: input.name,
        year: input.year,
        cycle: input.cycle,
        quarter: input.quarter || null,
        jurisdictionId: input.jurisdictionId,
        coverageNote: input.coverageNote,
        submit: input.submit,
      }),
    })
    return mapSupervisoryPlanDto(raw)
  }

  async addActivity(
    _planId: string,
    _activity: Omit<PlanActivity, 'id' | 'status' | 'progressPct'>,
    _actor: ActorContext,
  ): Promise<SupervisoryPlanDetail | undefined> {
    throw new Error('Adding plan activities after creation is not yet supported by the live API.')
  }

  async updateActivityStatus(
    _planId: string,
    _activityId: string,
    _status: PlanActivityStatus,
    _progressPct: number | undefined,
    _actor: ActorContext,
    _note?: string,
  ): Promise<SupervisoryPlanDetail | undefined> {
    throw new Error('Updating plan activity status is not yet supported by the live API.')
  }

  async recordChange(
    _planId: string,
    _type: 'Change' | 'Deferral' | 'Addition',
    _description: string,
    _actor: ActorContext,
  ): Promise<SupervisoryPlanDetail | undefined> {
    throw new Error('Recording plan change events is not yet supported by the live API.')
  }

  async submitForApproval(planId: string, _actor: ActorContext): Promise<SupervisoryPlanDetail | undefined> {
    const raw = await apiFetch<unknown>(`/api/v1/supervisory-plans/${encodeURIComponent(planId)}/submit`, {
      method: 'POST',
    })
    return mapSupervisoryPlanDto(raw)
  }

  async approve(
    planId: string,
    _actor: ActorContext,
    _comment?: string,
  ): Promise<SupervisoryPlanDetail | undefined> {
    const raw = await apiFetch<unknown>(`/api/v1/supervisory-plans/${encodeURIComponent(planId)}/approve`, {
      method: 'POST',
    })
    return mapSupervisoryPlanDto(raw)
  }

  async returnPlan(
    _planId: string,
    _actor: ActorContext,
    _comment: string,
  ): Promise<SupervisoryPlanDetail | undefined> {
    throw new Error('Returning supervisory plans is not yet supported by the live API.')
  }
}
