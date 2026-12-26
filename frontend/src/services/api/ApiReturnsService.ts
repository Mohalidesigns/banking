import { z } from 'zod'
import { apiFetch } from '@/services/api/apiClient'
import type { ReturnsDashboardData, ReturnsService } from '@/services/contracts/ReturnsService'
import type { ActorContext } from '@/types/common'
import type {
  InstitutionComplianceRow,
  ReturnSubmissionDetail,
  ReturnSubmissionQuery,
  ReturnsCalendarDay,
  ReturnsKpis,
  ReturnTypeRow,
  SubmissionRow,
} from '@/types/returns'
import type { ReturnReviewStatus, ReturnStatus } from '@/types/supervision'

const ReturnSubmissionDtoSchema = z.object({
  id: z.string(),
  createdAt: z.string().nullable().optional(),
  updatedAt: z.string().nullable().optional(),
  reference: z.string(),
  returnCode: z.string(),
  returnName: z.string(),
  institutionId: z.string(),
  institutionName: z.string().nullable().optional(),
  periodLabel: z.string(),
  dueDate: z.string(),
  submittedAt: z.string().nullable().optional(),
  status: z.string(),
  reviewStatus: z.string(),
  version: z.number(),
  validationStatus: z.string().nullable().optional(),
  fileName: z.string().nullable().optional(),
  reviewerNotes: z.string().nullable().optional(),
})

type ReturnSubmissionDto = z.infer<typeof ReturnSubmissionDtoSchema>

function normalizeReturnStatus(status: string): ReturnStatus {
  if (
    status === 'Submitted' ||
    status === 'Due Soon' ||
    status === 'Overdue' ||
    status === 'In Review' ||
    status === 'Accepted' ||
    status === 'Rejected'
  ) {
    return status
  }
  return 'Submitted'
}

function normalizeReviewStatus(status: string): ReturnReviewStatus {
  if (
    status === 'Awaiting Review' ||
    status === 'Under Review' ||
    status === 'Accepted' ||
    status === 'Rejected' ||
    status === 'Returned for Correction'
  ) {
    return status
  }
  return 'Awaiting Review'
}

function normalizeValidation(status: string | null | undefined): 'Passed' | 'Warnings' | 'Errors' | 'Not Run' {
  if (status === 'Passed' || status === 'Warnings' || status === 'Errors' || status === 'Not Run') {
    return status
  }
  return 'Not Run'
}

export function mapReturnSubmissionRow(raw: unknown): SubmissionRow {
  const dto: ReturnSubmissionDto = ReturnSubmissionDtoSchema.parse(raw)
  const institutionName = dto.institutionName ?? dto.institutionId
  return {
    id: dto.id,
    reference: dto.reference,
    returnCode: dto.returnCode,
    returnName: dto.returnName,
    institutionId: dto.institutionId,
    institutionName,
    institutionCode: institutionName.slice(0, 6).toUpperCase(),
    period: dto.periodLabel,
    dueDate: dto.dueDate,
    submittedAt: dto.submittedAt ?? undefined,
    status: normalizeReturnStatus(dto.status),
    version: dto.version,
    validation: normalizeValidation(dto.validationStatus),
    reviewStatus: normalizeReviewStatus(dto.reviewStatus),
  }
}

export function mapReturnSubmissionDetail(raw: unknown): ReturnSubmissionDetail {
  const dto: ReturnSubmissionDto = ReturnSubmissionDtoSchema.parse(raw)
  const row = mapReturnSubmissionRow(dto)
  return {
    ...row,
    definitionId: dto.returnCode,
    fileMetadata: dto.fileName
      ? {
          fileName: dto.fileName,
          format: 'Excel workbook',
          sizeKb: 0,
          uploadedAt: dto.submittedAt ?? dto.updatedAt ?? new Date().toISOString(),
          uploadedByName: dto.institutionName ?? 'Institution',
          checksum: '',
        }
      : undefined,
    data: [],
    reconciliation: [],
    reviewNotes: dto.reviewerNotes
      ? [
          {
            id: `note-${dto.id}`,
            at: dto.updatedAt ?? new Date().toISOString(),
            authorName: 'Supervisor',
            text: dto.reviewerNotes,
          },
        ]
      : [],
    versions: [
      {
        version: dto.version,
        submittedAt: dto.submittedAt ?? undefined,
        byName: dto.institutionName ?? 'Institution',
        note: dto.fileName ?? 'Submission',
        validation: row.validation,
        isCurrent: true,
      },
    ],
    activity: [],
  }
}

function filterRows(rows: SubmissionRow[], query: ReturnSubmissionQuery = {}): SubmissionRow[] {
  let out = rows
  if (query.institutionId) out = out.filter((r) => r.institutionId === query.institutionId)
  if (query.returnCode) out = out.filter((r) => r.returnCode === query.returnCode)
  if (query.status) out = out.filter((r) => r.status === query.status)
  if (query.reviewStatus) out = out.filter((r) => r.reviewStatus === query.reviewStatus)
  if (query.validation) out = out.filter((r) => r.validation === query.validation)
  if (query.period) out = out.filter((r) => r.period === query.period)
  if (query.search?.trim()) {
    const needle = query.search.trim().toLowerCase()
    out = out.filter((r) =>
      `${r.reference} ${r.returnCode} ${r.returnName} ${r.institutionName} ${r.period}`
        .toLowerCase()
        .includes(needle),
    )
  }
  return out
}

export class ApiReturnsService implements ReturnsService {
  async listSubmissions(query: ReturnSubmissionQuery = {}): Promise<SubmissionRow[]> {
    const raw = await apiFetch<unknown[]>('/api/v1/returns')
    return filterRows(raw.map(mapReturnSubmissionRow), query)
  }

  async dashboard(query: ReturnSubmissionQuery = {}): Promise<ReturnsDashboardData> {
    const rows = await this.listSubmissions(query)
    const received = rows.filter((r) => Boolean(r.submittedAt)).length
    const late = rows.filter((r) => r.status === 'Overdue').length
    const rejectedOrReturned = rows.filter(
      (r) => r.reviewStatus === 'Rejected' || r.reviewStatus === 'Returned for Correction',
    ).length
    const awaitingReview = rows.filter(
      (r) => r.reviewStatus === 'Awaiting Review' || r.reviewStatus === 'Under Review',
    ).length

    const kpis: ReturnsKpis = {
      expected: rows.length,
      received,
      pending: rows.length - received,
      late,
      rejectedOrReturned,
      awaitingReview,
    }

    const calMap = new Map<string, ReturnsCalendarDay['items']>()
    for (const r of rows) {
      const list = calMap.get(r.dueDate) ?? []
      list.push({
        id: r.id,
        reference: r.reference,
        returnCode: r.returnCode,
        institutionName: r.institutionName,
        kind: r.submittedAt ? 'submitted' : 'due',
        status: r.status,
      })
      calMap.set(r.dueDate, list)
    }
    const calendar: ReturnsCalendarDay[] = Array.from(calMap.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, items]) => ({ date, items }))

    const instMap = new Map<string, InstitutionComplianceRow>()
    for (const r of rows) {
      const entry = instMap.get(r.institutionId) ?? {
        institutionId: r.institutionId,
        institutionName: r.institutionName,
        institutionCode: r.institutionCode,
        expected: 0,
        received: 0,
        onTime: 0,
        late: 0,
        rejected: 0,
        compliancePct: 0,
      }
      entry.expected += 1
      if (r.submittedAt) entry.received += 1
      if (r.status === 'Overdue') entry.late += 1
      else if (r.submittedAt) entry.onTime += 1
      if (r.reviewStatus === 'Rejected') entry.rejected += 1
      entry.compliancePct = entry.expected === 0 ? 0 : Math.round((entry.onTime / entry.expected) * 100)
      instMap.set(r.institutionId, entry)
    }

    const typeMap = new Map<string, ReturnTypeRow>()
    for (const r of rows) {
      const entry = typeMap.get(r.returnCode) ?? {
        returnCode: r.returnCode,
        returnName: r.returnName,
        frequency: 'Monthly',
        expected: 0,
        received: 0,
        passed: 0,
        warnings: 0,
        errors: 0,
        awaitingReview: 0,
      }
      entry.expected += 1
      if (r.submittedAt) entry.received += 1
      if (r.validation === 'Passed') entry.passed += 1
      if (r.validation === 'Warnings') entry.warnings += 1
      if (r.validation === 'Errors') entry.errors += 1
      if (r.reviewStatus === 'Awaiting Review' || r.reviewStatus === 'Under Review') entry.awaitingReview += 1
      typeMap.set(r.returnCode, entry)
    }

    return {
      kpis,
      calendar,
      compliance: Array.from(instMap.values()),
      byType: Array.from(typeMap.values()),
      validationExceptions: [],
    }
  }

  async getSubmission(id: string): Promise<ReturnSubmissionDetail | undefined> {
    const raw = await apiFetch<unknown[]>('/api/v1/returns')
    const found = raw.map(mapReturnSubmissionDetail).find((r) => r.id === id)
    return found
  }

  async awaitingReviewCount(): Promise<number> {
    const rows = await this.listSubmissions()
    return rows.filter((r) => r.reviewStatus === 'Awaiting Review' || r.reviewStatus === 'Under Review').length
  }

  async runValidation(_id: string, _actor: ActorContext): Promise<ReturnSubmissionDetail | undefined> {
    throw new Error('Re-running validation rules is not yet supported by the live API.')
  }

  async startReview(_id: string, _actor: ActorContext): Promise<ReturnSubmissionDetail | undefined> {
    throw new Error('Starting review separately is not yet supported by the live API; submit a review decision instead.')
  }

  async addReviewNote(
    _id: string,
    _text: string,
    _actor: ActorContext,
  ): Promise<ReturnSubmissionDetail | undefined> {
    throw new Error('Standalone review notes are not yet supported by the live API.')
  }

  async decide(
    id: string,
    decision: 'Accepted' | 'Rejected' | 'Returned for Correction',
    note: string,
    _actor: ActorContext,
  ): Promise<ReturnSubmissionDetail | undefined> {
    const raw = await apiFetch<unknown>(`/api/v1/returns/${encodeURIComponent(id)}/review`, {
      method: 'POST',
      body: JSON.stringify({ decision, notes: note }),
    })
    return mapReturnSubmissionDetail(raw)
  }
}
