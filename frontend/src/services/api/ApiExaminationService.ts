import { z } from 'zod'
import { apiFetch, ApiRequestError } from '@/services/api/apiClient'
import type {
  CreateExaminationInput,
  ExaminationQuery,
  ExaminationService,
} from '@/services/contracts/ExaminationService'
import type { ActorContext, RiskRating } from '@/types/common'
import type {
  ExaminationDetail,
  ExaminationProcedure,
  ExaminationReport,
  ExaminationTeamMember,
  InformationRequest,
  ProcedureResultInput,
} from '@/types/examination'
import type { FindingDetail, RaiseFindingInput } from '@/types/finding'
import type { ExaminationStatus, ExaminationType } from '@/types/supervision'

const ExaminationDtoSchema = z.object({
  id: z.string(),
  createdAt: z.string().nullable().optional(),
  updatedAt: z.string().nullable().optional(),
  reference: z.string(),
  title: z.string(),
  institutionId: z.string(),
  institutionName: z.string().nullable().optional(),
  examType: z.string(),
  stage: z.string().nullable().optional(),
  status: z.string(),
  leadExaminerName: z.string().nullable().optional(),
  plannedStart: z.string().nullable().optional(),
  plannedEnd: z.string().nullable().optional(),
  scopeSummary: z.string().nullable().optional(),
})

type ExaminationDto = z.infer<typeof ExaminationDtoSchema>

const EXAM_TYPES: ReadonlySet<string> = new Set([
  'Comprehensive',
  'Thematic',
  'Targeted',
  'Follow-up',
  'AML/CFT',
  'Cybersecurity',
  'Maiden',
  'Routine',
  'Special',
  'Spot Check',
  'Joint',
])

function normalizeExamType(examType: string): ExaminationType {
  return EXAM_TYPES.has(examType) ? (examType as ExaminationType) : 'Comprehensive'
}

function normalizeStatus(status: string, stage?: string | null): ExaminationStatus {
  if (
    status === 'Draft' ||
    status === 'Planned' ||
    status === 'In Progress' ||
    status === 'Fieldwork' ||
    status === 'Reporting' ||
    status === 'Completed' ||
    status === 'Cancelled'
  ) {
    return status
  }
  if (status === 'Scheduled') return 'Planned'
  if (status === 'Closed') return 'Completed'
  if (stage === 'Fieldwork') return 'Fieldwork'
  if (stage === 'Reporting') return 'Reporting'
  return 'In Progress'
}

function progressFor(status: ExaminationStatus, stage?: string | null): number {
  if (status === 'Completed') return 100
  if (status === 'Reporting' || stage === 'Reporting') return 75
  if (status === 'Fieldwork' || stage === 'Fieldwork') return 50
  if (status === 'In Progress') return 35
  if (status === 'Planned') return 15
  return 0
}

export function mapExaminationDto(raw: unknown): ExaminationDetail {
  const dto: ExaminationDto = ExaminationDtoSchema.parse(raw)
  const status = normalizeStatus(dto.status, dto.stage)
  const startDate = dto.plannedStart ?? new Date().toISOString().slice(0, 10)
  const plannedEndDate = dto.plannedEnd ?? startDate
  const leadName = dto.leadExaminerName ?? 'Lead Examiner'
  const riskRating: RiskRating = 'Medium'

  return {
    id: dto.id,
    reference: dto.reference,
    title: dto.title,
    institutionId: dto.institutionId,
    type: normalizeExamType(dto.examType),
    scopeAreas: [],
    status,
    riskRating,
    leadExaminerId: '',
    leadExaminerName: leadName,
    teamMemberNames: [leadName],
    startDate,
    plannedEndDate,
    endDate: status === 'Completed' ? plannedEndDate : undefined,
    progressPct: progressFor(status, dto.stage),
    findingsCount: 0,
    openFindingsCount: 0,
    summary: dto.scopeSummary ?? '',
    jurisdictionId: '',
    department: 'Banking Supervision',
    scope: {
      objectives: dto.scopeSummary ?? '',
      domains: [],
      locations: [],
      productLines: [],
      methodologyName: 'Risk-Based Examination Framework',
      methodologyVersion: 'v1.0',
      reviewPeriodStart: startDate,
      reviewPeriodEnd: plannedEndDate,
    },
    team: [
      {
        staffId: '',
        name: leadName,
        roleInExamination: 'Team Lead',
        conflictDeclaration: 'None declared',
      },
    ],
    programmeRefs: [],
    milestones: [],
    reports: [],
    workflowHistory: dto.createdAt
      ? [
          {
            id: `wf-${dto.id}`,
            at: dto.createdAt,
            actorName: leadName,
            action: `Stage: ${dto.stage ?? status}`,
          },
        ]
      : [],
  }
}

function backendStageAndStatus(status: ExaminationStatus): { stage: string; status: string } {
  switch (status) {
    case 'Planned':
    case 'Draft':
      return { stage: 'Planning', status: 'Scheduled' }
    case 'Fieldwork':
    case 'In Progress':
      return { stage: 'Fieldwork', status: 'In Progress' }
    case 'Reporting':
      return { stage: 'Reporting', status: 'In Progress' }
    case 'Completed':
      return { stage: 'Closed', status: 'Completed' }
    case 'Cancelled':
      return { stage: 'Closed', status: 'Closed' }
  }
}

export class ApiExaminationService implements ExaminationService {
  async list(query: ExaminationQuery = {}): Promise<ExaminationDetail[]> {
    const raw = await apiFetch<unknown[]>('/api/v1/examinations')
    let rows = raw.map(mapExaminationDto)
    if (query.institutionId) rows = rows.filter((e) => e.institutionId === query.institutionId)
    if (query.type) rows = rows.filter((e) => e.type === query.type)
    if (query.status) rows = rows.filter((e) => e.status === query.status)
    if (query.teamLeadName) rows = rows.filter((e) => e.leadExaminerName === query.teamLeadName)
    if (query.dateFrom) rows = rows.filter((e) => e.startDate >= query.dateFrom!)
    if (query.dateTo) rows = rows.filter((e) => e.plannedEndDate <= query.dateTo!)
    if (query.search?.trim()) {
      const needle = query.search.trim().toLowerCase()
      rows = rows.filter((e) =>
        `${e.reference} ${e.title} ${e.leadExaminerName} ${e.type}`.toLowerCase().includes(needle),
      )
    }
    return rows
  }

  async getDetail(id: string): Promise<ExaminationDetail | undefined> {
    try {
      const raw = await apiFetch<unknown>(`/api/v1/examinations/${encodeURIComponent(id)}`)
      return mapExaminationDto(raw)
    } catch (err) {
      if (err instanceof ApiRequestError && err.status === 404) return undefined
      throw err
    }
  }

  async getByReference(reference: string): Promise<ExaminationDetail | undefined> {
    const all = await this.list()
    return all.find((e) => e.reference === reference)
  }

  async create(input: CreateExaminationInput, _actor: ActorContext): Promise<ExaminationDetail> {
    const raw = await apiFetch<unknown>('/api/v1/examinations', {
      method: 'POST',
      body: JSON.stringify({
        title: input.title,
        institutionId: input.institution.id,
        examType: input.type,
        plannedStart: input.startDate,
        plannedEnd: input.plannedEndDate,
        scopeSummary: input.objectives || input.summary || '',
      }),
    })
    return mapExaminationDto(raw)
  }

  async submitDraft(id: string, _actor: ActorContext): Promise<ExaminationDetail | undefined> {
    const raw = await apiFetch<unknown>(`/api/v1/examinations/${encodeURIComponent(id)}/stage`, {
      method: 'POST',
      body: JSON.stringify({ stage: 'Pre-Examination', status: 'Scheduled' }),
    })
    return mapExaminationDto(raw)
  }

  async assignTeam(
    _id: string,
    _team: ExaminationTeamMember[],
    _actor: ActorContext,
  ): Promise<ExaminationDetail | undefined> {
    throw new Error('Assigning examination teams is not yet supported by the live API.')
  }

  async startFieldwork(id: string, _actor: ActorContext): Promise<ExaminationDetail | undefined> {
    const raw = await apiFetch<unknown>(`/api/v1/examinations/${encodeURIComponent(id)}/stage`, {
      method: 'POST',
      body: JSON.stringify({ stage: 'Fieldwork', status: 'In Progress' }),
    })
    return mapExaminationDto(raw)
  }

  async setStatus(
    id: string,
    status: ExaminationStatus,
    _actor: ActorContext,
    _note?: string,
  ): Promise<ExaminationDetail | undefined> {
    const raw = await apiFetch<unknown>(`/api/v1/examinations/${encodeURIComponent(id)}/stage`, {
      method: 'POST',
      body: JSON.stringify(backendStageAndStatus(status)),
    })
    return mapExaminationDto(raw)
  }

  // Work programme, information requests, and examination reports do not have dedicated backend endpoints yet.
  async procedures(_examinationId: string): Promise<ExaminationProcedure[]> {
    return []
  }

  async getProcedure(_id: string): Promise<ExaminationProcedure | undefined> {
    return undefined
  }

  async startProcedure(_id: string, _actor: ActorContext): Promise<ExaminationProcedure | undefined> {
    throw new Error('Work programme procedures are not yet supported by the live API.')
  }

  async saveProcedureDraft(
    _id: string,
    _input: ProcedureResultInput,
    _actor: ActorContext,
  ): Promise<ExaminationProcedure | undefined> {
    throw new Error('Work programme procedures are not yet supported by the live API.')
  }

  async submitProcedure(
    _id: string,
    _input: ProcedureResultInput,
    _actor: ActorContext,
  ): Promise<ExaminationProcedure | undefined> {
    throw new Error('Work programme procedures are not yet supported by the live API.')
  }

  async returnProcedure(
    _id: string,
    _actor: ActorContext,
    _comment: string,
  ): Promise<ExaminationProcedure | undefined> {
    throw new Error('Work programme procedures are not yet supported by the live API.')
  }

  async approveProcedure(
    _id: string,
    _actor: ActorContext,
    _comment?: string,
  ): Promise<ExaminationProcedure | undefined> {
    throw new Error('Work programme procedures are not yet supported by the live API.')
  }

  async addSample(
    _procedureId: string,
    _sample: { label: string; population: string; outcome: 'Satisfactory' | 'Exception'; note?: string },
    _actor: ActorContext,
  ): Promise<ExaminationProcedure | undefined> {
    throw new Error('Work programme samples are not yet supported by the live API.')
  }

  async addProcedureComment(
    _procedureId: string,
    _text: string,
    _actor: ActorContext,
  ): Promise<ExaminationProcedure | undefined> {
    throw new Error('Work programme comments are not yet supported by the live API.')
  }

  async attachEvidence(
    _procedureId: string,
    _evidenceId: string,
    _actor: ActorContext,
  ): Promise<ExaminationProcedure | undefined> {
    throw new Error('Procedure evidence linking is not yet supported by the live API.')
  }

  async raiseFindingFromProcedure(
    _procedureId: string,
    _input: RaiseFindingInput,
    _actor: ActorContext,
  ): Promise<FindingDetail> {
    throw new Error('Raising findings from procedures is not yet supported by the live API.')
  }

  async informationRequests(_examinationId: string): Promise<InformationRequest[]> {
    return []
  }

  async createInformationRequest(
    _examinationId: string,
    _input: { title: string; templateName?: string; documents: string[]; deadline: string; recipientNames: string[] },
    _actor: ActorContext,
  ): Promise<InformationRequest | undefined> {
    throw new Error('Information requests are not yet supported by the live API.')
  }

  async setRequestItemStatus(
    _requestId: string,
    _itemId: string,
    _status: InformationRequest['items'][number]['status'],
    _actor: ActorContext,
  ): Promise<InformationRequest | undefined> {
    throw new Error('Information requests are not yet supported by the live API.')
  }

  async reports(_examinationId: string): Promise<ExaminationReport[]> {
    return []
  }

  async submitReportForApproval(
    _examinationId: string,
    _reportId: string,
    _actor: ActorContext,
  ): Promise<ExaminationReport | undefined> {
    throw new Error('Examination reports are not yet supported by the live API.')
  }

  async approveReport(
    _examinationId: string,
    _reportId: string,
    _actor: ActorContext,
  ): Promise<ExaminationReport | undefined> {
    throw new Error('Examination reports are not yet supported by the live API.')
  }

  async refreshDraftReport(
    _examinationId: string,
    _actor: ActorContext,
  ): Promise<ExaminationReport | undefined> {
    throw new Error('Examination reports are not yet supported by the live API.')
  }
}
