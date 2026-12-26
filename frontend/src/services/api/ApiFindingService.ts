import { z } from 'zod'
import { apiFetch, ApiRequestError } from '@/services/api/apiClient'
import type { FindingQuery, FindingService } from '@/services/contracts/FindingService'
import type { ActorContext, RiskRating } from '@/types/common'
import type {
  FindingDetail,
  FiveCs,
  ManagementResponse,
  RaiseFindingInput,
} from '@/types/finding'
import type { FindingStatus, SupervisoryFinding } from '@/types/supervision'

const SupervisoryFindingDtoSchema = z.object({
  id: z.string(),
  createdAt: z.string().nullable().optional(),
  updatedAt: z.string().nullable().optional(),
  reference: z.string(),
  examinationId: z.string().nullable().optional(),
  examinationRef: z.string().nullable().optional(),
  institutionId: z.string(),
  institutionName: z.string().nullable().optional(),
  title: z.string(),
  institutionFacingSummary: z.string().nullable().optional(),
  fiveCsJson: z.string().nullable().optional(),
  severity: z.string(),
  domain: z.string(),
  status: z.string(),
  raisedByName: z.string().nullable().optional(),
  dueDate: z.string().nullable().optional(),
})

type SupervisoryFindingDto = z.infer<typeof SupervisoryFindingDtoSchema>

const FiveCsSchema = z.object({
  condition: z.string().default(''),
  criteria: z.string().default(''),
  cause: z.string().default(''),
  consequence: z.string().default(''),
  recommendation: z.string().default(''),
})

const CATEGORIES: ReadonlySet<string> = new Set([
  'Credit',
  'Liquidity',
  'Governance',
  'AML/CFT',
  'Cybersecurity',
  'Operations',
  'Consumer Protection',
  'Capital',
])

function normalizeCategory(domain: string): SupervisoryFinding['category'] {
  return CATEGORIES.has(domain) ? (domain as SupervisoryFinding['category']) : 'Operations'
}

function normalizeRisk(severity: string): RiskRating {
  if (severity === 'Low' || severity === 'Medium' || severity === 'High' || severity === 'Critical') {
    return severity
  }
  return 'Medium'
}

function normalizeStatus(status: string): FindingStatus {
  if (
    status === 'Draft' ||
    status === 'Under Review' ||
    status === 'Confirmed' ||
    status === 'Remediation In Progress' ||
    status === 'Closed' ||
    status === 'Escalated'
  ) {
    return status
  }
  if (status === 'Approved') return 'Confirmed'
  return 'Under Review'
}

function parseFiveCs(raw: string | null | undefined, fallbackCondition: string): FiveCs {
  if (raw) {
    try {
      const parsed = FiveCsSchema.safeParse(JSON.parse(raw))
      if (parsed.success) return parsed.data
    } catch {
      // fall through to summary fallback
    }
  }
  return {
    condition: fallbackCondition,
    criteria: '',
    cause: '',
    consequence: '',
    recommendation: '',
  }
}

export function mapFindingDto(raw: unknown): FindingDetail {
  const dto: SupervisoryFindingDto = SupervisoryFindingDtoSchema.parse(raw)
  const summary = dto.institutionFacingSummary ?? ''
  return {
    id: dto.id,
    reference: dto.reference,
    institutionId: dto.institutionId,
    examinationId: dto.examinationId ?? undefined,
    examinationRef: dto.examinationRef ?? undefined,
    title: dto.title,
    description: summary,
    riskRating: normalizeRisk(dto.severity),
    category: normalizeCategory(dto.domain),
    status: normalizeStatus(dto.status),
    raisedDate: dto.createdAt?.slice(0, 10) ?? new Date().toISOString().slice(0, 10),
    dueDate: dto.dueDate ?? new Date().toISOString().slice(0, 10),
    ownerName: dto.raisedByName ?? 'Supervisory Examiner',
    fiveCs: parseFiveCs(dto.fiveCsJson, summary),
    severityRationale: '',
    breachClassification: 'Deficiency',
    regulatoryReference: '',
    institutionOwnerRole: 'Chief Compliance Officer',
    crossDomainLinks: [],
    evidenceLinks: [],
    managementResponses: [],
    approvalTrail: [],
  }
}

export class ApiFindingService implements FindingService {
  async list(query: FindingQuery = {}): Promise<FindingDetail[]> {
    const raw = await apiFetch<unknown[]>('/api/v1/findings')
    let rows = raw.map(mapFindingDto)
    if (query.institutionId) rows = rows.filter((f) => f.institutionId === query.institutionId)
    if (query.examinationId) rows = rows.filter((f) => f.examinationId === query.examinationId)
    if (query.domain) rows = rows.filter((f) => f.category === query.domain)
    if (query.severity) rows = rows.filter((f) => f.riskRating === query.severity)
    if (query.status) rows = rows.filter((f) => f.status === query.status)
    if (query.view === 'open') rows = rows.filter((f) => f.status !== 'Closed')
    if (query.search?.trim()) {
      const needle = query.search.trim().toLowerCase()
      rows = rows.filter((f) =>
        `${f.reference} ${f.title} ${f.category} ${f.ownerName}`.toLowerCase().includes(needle),
      )
    }
    return rows
  }

  async getById(id: string): Promise<FindingDetail | undefined> {
    try {
      const raw = await apiFetch<unknown>(`/api/v1/findings/${encodeURIComponent(id)}`)
      return mapFindingDto(raw)
    } catch (err) {
      if (err instanceof ApiRequestError && err.status === 404) return undefined
      throw err
    }
  }

  async getByReference(reference: string): Promise<FindingDetail | undefined> {
    const all = await this.list()
    return all.find((f) => f.reference === reference)
  }

  async awaitingReviewCount(): Promise<number> {
    const all = await this.list()
    return all.filter((f) => f.status === 'Under Review').length
  }

  async raise(input: RaiseFindingInput, _actor: ActorContext): Promise<FindingDetail> {
    const raw = await apiFetch<unknown>('/api/v1/findings', {
      method: 'POST',
      body: JSON.stringify({
        examinationId: input.examinationId || null,
        institutionId: input.institutionId,
        title: input.title,
        institutionFacingSummary: input.fiveCs.condition || input.title,
        fiveCsJson: JSON.stringify(input.fiveCs),
        severity: input.riskRating,
        domain: input.category,
        dueDate: input.dueDate,
      }),
    })
    return mapFindingDto(raw)
  }

  async submitForReview(
    _id: string,
    _actor: ActorContext,
    _comment?: string,
  ): Promise<FindingDetail | undefined> {
    throw new Error('Submitting findings for review separately is not yet supported by the live API.')
  }

  async returnForRework(
    _id: string,
    _actor: ActorContext,
    _comment: string,
  ): Promise<FindingDetail | undefined> {
    throw new Error('Returning findings for rework is not yet supported by the live API.')
  }

  async approve(
    id: string,
    _actor: ActorContext,
    _comment?: string,
  ): Promise<FindingDetail | undefined> {
    const raw = await apiFetch<unknown>(`/api/v1/findings/${encodeURIComponent(id)}/approve`, {
      method: 'POST',
    })
    return mapFindingDto(raw)
  }

  async escalate(
    _id: string,
    _actor: ActorContext,
    _comment: string,
  ): Promise<FindingDetail | undefined> {
    throw new Error('Escalating findings is not yet supported by the live API.')
  }

  async close(
    _id: string,
    _actor: ActorContext,
    _rationale: string,
  ): Promise<FindingDetail | undefined> {
    throw new Error('Closing findings directly is not yet supported by the live API.')
  }

  async addManagementResponse(
    _id: string,
    _input: Omit<ManagementResponse, 'id' | 'findingId'>,
    _actor: ActorContext,
  ): Promise<FindingDetail | undefined> {
    throw new Error('Recording management responses is not yet supported by the live API.')
  }
}
