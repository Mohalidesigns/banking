import { z } from 'zod'
import { apiFetch, ApiRequestError } from '@/services/api/apiClient'
import { specialistRepository } from '@/mocks/repositories/specialistRepository'
import type { SpecialistService } from '@/services/contracts/SpecialistService'
import type { ActorContext } from '@/types/common'
import type { SupervisoryDomain } from '@/types/regulatory'
import type {
  CreateSpecialistAssessmentInput,
  RecordChecklistResultInput,
  RequestEvidenceInput,
  SpecialistAssessmentDetail,
  SpecialistAssessmentRow,
  SpecialistAssessmentStatus,
  SpecialistConclusion,
  SpecialistDashboard,
  SpecialistDomainSpec,
  SpecialistFindingRow,
  SpecialistQuery,
} from '@/types/specialist'

const SpecialistAssessmentDtoSchema = z.object({
  id: z.string(),
  createdAt: z.string().nullable().optional(),
  updatedAt: z.string().nullable().optional(),
  reference: z.string(),
  domain: z.string(),
  institutionId: z.string(),
  institutionName: z.string().nullable().optional(),
  title: z.string(),
  status: z.string(),
  leadSpecialistName: z.string().nullable().optional(),
  riskRating: z.string().nullable().optional(),
  checklistSummary: z.string().nullable().optional(),
  reportDraft: z.string().nullable().optional(),
})

type SpecialistAssessmentDto = z.infer<typeof SpecialistAssessmentDtoSchema>

const DOMAINS: ReadonlySet<string> = new Set([
  'prudential',
  'governance',
  'erm',
  'cybersecurity',
  'aml',
  'operations',
  'consumer-protection',
])

function normalizeDomain(domain: string): SupervisoryDomain {
  const lower = domain.toLowerCase()
  if (DOMAINS.has(lower)) return lower as SupervisoryDomain
  if (lower.includes('cyber') || lower.includes('it')) return 'cybersecurity'
  if (lower.includes('aml')) return 'aml'
  if (lower.includes('gov')) return 'governance'
  if (lower.includes('erm') || lower.includes('enterprise')) return 'erm'
  if (lower.includes('consumer')) return 'consumer-protection'
  return 'operations'
}

function normalizeStatus(status: string): SpecialistAssessmentStatus {
  if (status === 'Planned' || status === 'In Progress' || status === 'In Review' || status === 'Completed') {
    return status
  }
  if (status === 'Report Issued') return 'In Review'
  return 'Planned'
}

function reportStatusFor(status: string): SpecialistAssessmentRow['report']['status'] {
  if (status === 'Completed' || status === 'Report Issued') return 'Issued (demo)'
  if (status === 'In Review') return 'In Review'
  return 'Draft'
}

export function mapSpecialistDto(raw: unknown): SpecialistAssessmentRow {
  const dto: SpecialistAssessmentDto = SpecialistAssessmentDtoSchema.parse(raw)
  const institutionName = dto.institutionName ?? dto.institutionId
  const createdDate = dto.createdAt?.slice(0, 10) ?? new Date().toISOString().slice(0, 10)
  const status = normalizeStatus(dto.status)
  return {
    id: dto.id,
    reference: dto.reference,
    domain: normalizeDomain(dto.domain),
    institutionId: dto.institutionId,
    institutionName,
    institutionCode: institutionName.slice(0, 6).toUpperCase(),
    institutionCategory: 'Commercial Bank',
    title: dto.title,
    type: 'Targeted Review',
    status,
    periodCovered: `${createdDate.slice(0, 4)} Cycle`,
    startDate: createdDate,
    targetDate: createdDate,
    completedDate: status === 'Completed' ? (dto.updatedAt?.slice(0, 10) ?? createdDate) : undefined,
    leadName: dto.leadSpecialistName ?? 'Lead Specialist',
    teamNames: [dto.leadSpecialistName ?? 'Lead Specialist'],
    scopeSummary: dto.checklistSummary ?? '',
    requirementCitations: [],
    relations: [],
    report: {
      status: reportStatusFor(dto.status),
      executiveSummary: dto.reportDraft ?? '',
      sections: [],
      storageNote: 'Live backend specialist report.',
    },
    lastActivityAt: dto.updatedAt ?? dto.createdAt ?? new Date().toISOString(),
    checklistProgress: { completed: 0, total: 0 },
    openFindingCount: 0,
  }
}

function toDetail(row: SpecialistAssessmentRow, history: SpecialistAssessmentRow[]): SpecialistAssessmentDetail {
  return {
    assessment: row,
    institution: {
      id: row.institutionId,
      name: row.institutionName,
      code: row.institutionCode,
      category: row.institutionCategory,
      riskRating: 'Medium',
    },
    checklist: [],
    evidence: [],
    findings: [],
    requirements: [],
    history,
    progress: row.checklistProgress,
  }
}

export class ApiSpecialistService implements SpecialistService {
  async domainSpec(domain: SupervisoryDomain): Promise<SpecialistDomainSpec | undefined> {
    return specialistRepository.domainSpec(domain)
  }

  async dashboard(domain: SupervisoryDomain): Promise<SpecialistDashboard | undefined> {
    const spec = specialistRepository.domainSpec(domain)
    if (!spec) return undefined
    const rows = await this.list({ domain })
    const uniqueInsts = new Set(rows.map((r) => r.institutionId))
    return {
      domain,
      totals: {
        institutionsCovered: uniqueInsts.size,
        activeAssessments: rows.filter((r) => r.status !== 'Completed').length,
        completedThisYear: rows.filter((r) => r.status === 'Completed').length,
        openFindings: 0,
        overdueEvidenceRequests: 0,
      },
      maturityDistribution: [1, 2, 3, 4, 5].map((score) => ({
        score,
        label: `Level ${score}`,
        count: 0,
      })),
      submoduleCoverage: spec.submodules.map((sub) => ({
        key: sub.key,
        label: sub.label,
        assessments: rows.length,
        deficientItems: 0,
        maturityScore: 3,
      })),
      posture: Array.from(uniqueInsts).map((instId) => {
        const instRows = rows.filter((r) => r.institutionId === instId)
        return {
          institutionId: instId,
          institutionName: instRows[0]?.institutionName ?? instId,
          institutionCode: instRows[0]?.institutionCode ?? '',
          riskRating: 'Medium',
          openAssessments: instRows.filter((r) => r.status !== 'Completed').length,
          openFindingCount: 0,
          trend: 'Stable',
          latestAssessmentRef: instRows[0]?.reference,
        }
      }),
      recentRelations: [],
    }
  }

  async list(query: SpecialistQuery = {}): Promise<SpecialistAssessmentRow[]> {
    const qs = query.domain ? `?domain=${encodeURIComponent(query.domain)}` : ''
    const raw = await apiFetch<unknown[]>(`/api/v1/specialist/assessments${qs}`)
    let rows = raw.map(mapSpecialistDto)
    if (query.institutionId) rows = rows.filter((r) => r.institutionId === query.institutionId)
    if (query.status) rows = rows.filter((r) => r.status === query.status)
    if (query.type) rows = rows.filter((r) => r.type === query.type)
    if (query.search?.trim()) {
      const needle = query.search.trim().toLowerCase()
      rows = rows.filter((r) =>
        `${r.reference} ${r.title} ${r.institutionName}`.toLowerCase().includes(needle),
      )
    }
    return rows
  }

  async detail(referenceOrId: string): Promise<SpecialistAssessmentDetail | undefined> {
    try {
      const raw = await apiFetch<unknown>(
        `/api/v1/specialist/assessments/${encodeURIComponent(referenceOrId)}`,
      )
      const row = mapSpecialistDto(raw)
      return toDetail(row, [])
    } catch (err) {
      if (err instanceof ApiRequestError && (err.status === 404 || err.status === 400)) {
        const all = await this.list()
        const match = all.find((a) => a.reference === referenceOrId || a.id === referenceOrId)
        return match ? toDetail(match, []) : undefined
      }
      throw err
    }
  }

  async domainFindings(_domain: SupervisoryDomain): Promise<SpecialistFindingRow[]> {
    return []
  }

  async create(
    input: CreateSpecialistAssessmentInput,
    _actor: ActorContext,
  ): Promise<SpecialistAssessmentRow | undefined> {
    const raw = await apiFetch<unknown>('/api/v1/specialist/assessments', {
      method: 'POST',
      body: JSON.stringify({
        domain: input.domain,
        institutionId: input.institutionId,
        title: input.title,
        riskRating: 'Medium',
        checklistSummary: input.scopeSummary || input.title,
      }),
    })
    return mapSpecialistDto(raw)
  }

  async start(id: string, _actor: ActorContext): Promise<SpecialistAssessmentRow | undefined> {
    const raw = await apiFetch<unknown>(`/api/v1/specialist/assessments/${encodeURIComponent(id)}/start`, {
      method: 'POST',
    })
    return mapSpecialistDto(raw)
  }

  async submitForReview(id: string, _actor: ActorContext): Promise<SpecialistAssessmentRow | undefined> {
    const raw = await apiFetch<unknown>(
      `/api/v1/specialist/assessments/${encodeURIComponent(id)}/submit-review`,
      {
        method: 'POST',
        body: JSON.stringify({ reportDraft: 'Submitted for supervisory review.' }),
      },
    )
    return mapSpecialistDto(raw)
  }

  async recordChecklistResult(
    _itemId: string,
    _input: RecordChecklistResultInput,
    _actor: ActorContext,
  ): Promise<SpecialistAssessmentDetail | undefined> {
    throw new Error('Checklist item conclusions are not yet supported by the live API.')
  }

  async requestEvidence(
    _input: RequestEvidenceInput,
    _actor: ActorContext,
  ): Promise<SpecialistAssessmentDetail | undefined> {
    throw new Error('Specialist evidence requests are not yet supported by the live API.')
  }

  async receiveEvidence(_id: string, _actor: ActorContext): Promise<SpecialistAssessmentDetail | undefined> {
    throw new Error('Specialist evidence receipt is not yet supported by the live API.')
  }

  async reviewEvidence(
    _id: string,
    _verdict: 'Reviewed' | 'Insufficient',
    _note: string,
    _actor: ActorContext,
  ): Promise<SpecialistAssessmentDetail | undefined> {
    throw new Error('Specialist evidence review is not yet supported by the live API.')
  }

  async saveReportDraft(
    id: string,
    executiveSummary: string,
    _actor: ActorContext,
  ): Promise<SpecialistAssessmentDetail | undefined> {
    const raw = await apiFetch<unknown>(
      `/api/v1/specialist/assessments/${encodeURIComponent(id)}/submit-review`,
      {
        method: 'POST',
        body: JSON.stringify({ reportDraft: executiveSummary }),
      },
    )
    return toDetail(mapSpecialistDto(raw), [])
  }

  async submitReport(id: string, _actor: ActorContext): Promise<SpecialistAssessmentDetail | undefined> {
    const raw = await apiFetch<unknown>(
      `/api/v1/specialist/assessments/${encodeURIComponent(id)}/submit-review`,
      {
        method: 'POST',
        body: JSON.stringify({ reportDraft: 'Report submitted for approval.' }),
      },
    )
    return toDetail(mapSpecialistDto(raw), [])
  }

  async requestReportChanges(
    _id: string,
    _note: string,
    _actor: ActorContext,
  ): Promise<SpecialistAssessmentDetail | undefined> {
    throw new Error('Requesting specialist report changes is not yet supported by the live API.')
  }

  async issueReport(id: string, _actor: ActorContext): Promise<SpecialistAssessmentDetail | undefined> {
    const raw = await apiFetch<unknown>(
      `/api/v1/specialist/assessments/${encodeURIComponent(id)}/issue-report`,
      { method: 'POST' },
    )
    return toDetail(mapSpecialistDto(raw), [])
  }

  async completeAssessment(
    id: string,
    _conclusion: SpecialistConclusion,
    _maturityScore: number,
    _actor: ActorContext,
  ): Promise<SpecialistAssessmentDetail | undefined> {
    const raw = await apiFetch<unknown>(
      `/api/v1/specialist/assessments/${encodeURIComponent(id)}/complete`,
      { method: 'POST' },
    )
    return toDetail(mapSpecialistDto(raw), [])
  }
}
