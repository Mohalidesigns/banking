import { z } from 'zod'
import { apiFetch } from '@/services/api/apiClient'
import type { EarlyWarningService } from '@/services/contracts/SurveillanceService'
import type { ActorContext } from '@/types/common'
import type { AlertStatus } from '@/types/supervision'
import type { AlertQuery, AlertRow, EarlyWarningAlertDetail } from '@/types/surveillance'

const EarlyWarningAlertDtoSchema = z.object({
  id: z.string(),
  createdAt: z.string().nullable().optional(),
  updatedAt: z.string().nullable().optional(),
  reference: z.string(),
  institutionId: z.string(),
  institutionName: z.string().nullable().optional(),
  sourceReturnRef: z.string().nullable().optional(),
  indicatorCode: z.string(),
  severity: z.string(),
  status: z.string(),
  title: z.string(),
  triggerSummary: z.string().nullable().optional(),
  assignedToName: z.string().nullable().optional(),
  linkedExamRef: z.string().nullable().optional(),
})

type EarlyWarningAlertDto = z.infer<typeof EarlyWarningAlertDtoSchema>

function normalizeSeverity(severity: string): 'critical' | 'warning' | 'info' {
  const lower = severity.toLowerCase()
  if (lower === 'critical' || lower === 'red' || lower === 'high') return 'critical'
  if (lower === 'warning' || lower === 'amber' || lower === 'medium') return 'warning'
  return 'info'
}

function normalizeStatus(status: string): AlertStatus {
  if (
    status === 'Open' ||
    status === 'Acknowledged' ||
    status === 'Escalated' ||
    status === 'Resolved' ||
    status === 'Dismissed'
  ) {
    return status
  }
  return 'Open'
}

export function mapEarlyWarningDto(raw: unknown): AlertRow {
  const dto: EarlyWarningAlertDto = EarlyWarningAlertDtoSchema.parse(raw)
  const institutionName = dto.institutionName ?? dto.institutionId
  const triggeredAt = dto.createdAt ?? new Date().toISOString()
  return {
    id: dto.id,
    reference: dto.reference,
    institutionId: dto.institutionId,
    institutionName,
    institutionCode: institutionName.slice(0, 6).toUpperCase(),
    indicator: dto.indicatorCode,
    severity: normalizeSeverity(dto.severity),
    triggeredAt,
    threshold: 'Configured',
    currentValue: dto.title,
    message: dto.triggerSummary ?? dto.title,
    status: normalizeStatus(dto.status),
    assignedToName: dto.assignedToName ?? undefined,
    triggerExplanation: dto.triggerSummary ?? dto.title,
    ruleCode: dto.indicatorCode,
    ruleVersion: 'v1.0',
    thresholdNote: 'Threshold rule configured on backend.',
    sourceReturn: dto.sourceReturnRef
      ? {
          submissionId: dto.sourceReturnRef,
          returnCode: dto.sourceReturnRef,
          period: triggeredAt.slice(0, 10),
        }
      : undefined,
    historicalTrend: [],
    relatedAlertRefs: [],
    assessments: [],
    escalationHistory: [
      {
        id: `esc-${dto.id}`,
        at: triggeredAt,
        byName: 'Surveillance Engine',
        action: 'Raised',
        note: dto.triggerSummary ?? undefined,
      },
    ],
    linkedExamination: dto.linkedExamRef
      ? {
          reference: dto.linkedExamRef,
          id: dto.linkedExamRef,
          status: 'Scheduled',
        }
      : undefined,
  }
}

export class ApiEarlyWarningService implements EarlyWarningService {
  async list(query: AlertQuery = {}): Promise<AlertRow[]> {
    const raw = await apiFetch<unknown[]>('/api/v1/early-warnings')
    let rows = raw.map(mapEarlyWarningDto)
    if (query.institutionId) rows = rows.filter((a) => a.institutionId === query.institutionId)
    if (query.severity) rows = rows.filter((a) => a.severity === query.severity)
    if (query.status) rows = rows.filter((a) => a.status === query.status)
    if (query.indicator) rows = rows.filter((a) => a.indicator === query.indicator)
    if (query.search?.trim()) {
      const needle = query.search.trim().toLowerCase()
      rows = rows.filter((a) =>
        `${a.reference} ${a.indicator} ${a.institutionName} ${a.message}`.toLowerCase().includes(needle),
      )
    }
    return rows
  }

  async getById(id: string): Promise<EarlyWarningAlertDetail | undefined> {
    const all = await this.list()
    return all.find((a) => a.id === id)
  }

  async getByReference(reference: string): Promise<EarlyWarningAlertDetail | undefined> {
    const all = await this.list()
    return all.find((a) => a.reference === reference)
  }

  async acknowledge(id: string, _actor: ActorContext): Promise<EarlyWarningAlertDetail | undefined> {
    const raw = await apiFetch<unknown>(`/api/v1/early-warnings/${encodeURIComponent(id)}/acknowledge`, {
      method: 'POST',
    })
    return mapEarlyWarningDto(raw)
  }

  async assign(_id: string, _analystName: string, _actor: ActorContext): Promise<EarlyWarningAlertDetail | undefined> {
    throw new Error('Assigning early-warning alerts is not yet supported by the live API.')
  }

  async addAssessment(_id: string, _text: string, _actor: ActorContext): Promise<EarlyWarningAlertDetail | undefined> {
    throw new Error('Adding alert assessments is not yet supported by the live API.')
  }

  async escalate(_id: string, _note: string, _actor: ActorContext): Promise<EarlyWarningAlertDetail | undefined> {
    throw new Error('Escalating early-warning alerts is not yet supported by the live API.')
  }

  async dismiss(_id: string, _reason: string, _actor: ActorContext): Promise<EarlyWarningAlertDetail | undefined> {
    throw new Error('Dismissing early-warning alerts is not yet supported by the live API.')
  }

  async resolve(_id: string, _note: string, _actor: ActorContext): Promise<EarlyWarningAlertDetail | undefined> {
    throw new Error('Resolving early-warning alerts is not yet supported by the live API.')
  }

  async linkExamination(
    id: string,
    _examination: { reference: string; id: string; status: string },
    _actor: ActorContext,
  ): Promise<EarlyWarningAlertDetail | undefined> {
    const raw = await apiFetch<unknown>(
      `/api/v1/early-warnings/${encodeURIComponent(id)}/convert-to-exam`,
      { method: 'POST' },
    )
    return mapEarlyWarningDto(raw)
  }

  async linkAction(
    _id: string,
    _action: NonNullable<EarlyWarningAlertDetail['linkedAction']>,
    _actor: ActorContext,
  ): Promise<EarlyWarningAlertDetail | undefined> {
    throw new Error('Linking generic supervisory actions to alerts is not yet supported by the live API.')
  }
}
