import { z } from 'zod'
import { apiFetch } from '@/services/api/apiClient'
import { MockIntelligenceService } from '@/services/mock/MockIntelligenceService'
import type { IntelligenceService, ReportQuery } from '@/services/contracts/IntelligenceService'
import type { ActorContext } from '@/types/common'
import type {
  AiAskInput,
  AiConversation,
  AiSuggestedPrompt,
  BenchmarkComparison,
  BenchmarkIndicatorSpec,
  BuildReportInput,
  EmergingRiskTheme,
  GenerateIntelligenceReportInput,
  IndustryOverview,
  IntelligenceReport,
  InterbankExposure,
  MacroprudentialScenario,
  PeerGroup,
  ReportDefinition,
  ReportStatus,
  ReportTypeCode,
  SectorCreditExposure,
  SupervisoryReport,
  SystemicRiskEntry,
  ThematicCycle,
  ThirdPartyExposure,
} from '@/types/intelligence'

const SupervisoryReportDtoSchema = z.object({
  id: z.string(),
  createdAt: z.string().nullable().optional(),
  updatedAt: z.string().nullable().optional(),
  reference: z.string(),
  title: z.string(),
  reportType: z.string(),
  periodLabel: z.string(),
  status: z.string(),
  authorName: z.string().nullable().optional(),
  publishedAt: z.string().nullable().optional(),
  summary: z.string().nullable().optional(),
})

const PeerBenchmarkRowDtoSchema = z.object({
  institutionId: z.string(),
  code: z.string(),
  tradingName: z.string(),
  category: z.string(),
  riskRating: z.string(),
  totalAssetsMM: z.number(),
  openFindingsCount: z.number(),
})

const SystemicRiskSummaryDtoSchema = z.object({
  totalInstitutions: z.number(),
  criticalOrHighRiskCount: z.number(),
  activeWatchlistCount: z.number(),
  openEarlyWarningsCount: z.number(),
  riskDistribution: z.record(z.string(), z.number()),
})

const REPORT_TYPE_CODES: ReadonlySet<string> = new Set([
  'RPT-EXM',
  'RPT-RSK',
  'RPT-PRU',
  'RPT-CAP',
  'RPT-ASQ',
  'RPT-LIQ',
  'RPT-GOV',
  'RPT-CYB',
  'RPT-AML',
  'RPT-CPC',
  'RPT-ENF',
  'RPT-IND',
  'RPT-PLN',
])

function normalizeTypeCode(code: string): ReportTypeCode {
  return REPORT_TYPE_CODES.has(code) ? (code as ReportTypeCode) : 'RPT-IND'
}

function normalizeReportStatus(status: string): ReportStatus {
  if (
    status === 'Draft' ||
    status === 'In Review' ||
    status === 'Approved' ||
    status === 'Returned' ||
    status === 'Generated (demo)'
  ) {
    return status
  }
  if (status === 'Published') return 'Approved'
  return 'Draft'
}

export function mapSupervisoryReportDto(raw: unknown): SupervisoryReport {
  const dto = SupervisoryReportDtoSchema.parse(raw)
  const now = new Date().toISOString()
  const typeCode = normalizeTypeCode(dto.reportType)
  return {
    id: dto.id,
    reference: dto.reference,
    typeCode,
    typeName: dto.reportType,
    title: dto.title,
    portfolio: 'All supervised institutions',
    period: dto.periodLabel,
    status: normalizeReportStatus(dto.status),
    version: '1.0',
    authorName: dto.authorName ?? 'Supervisory Analyst',
    sections: [],
    dataScope: dto.summary ?? '',
    sourceRefs: [],
    approvalTrail: [],
    comments: [],
    generatedAt: dto.publishedAt ?? undefined,
    createdAt: dto.createdAt ?? now,
    updatedAt: dto.updatedAt ?? dto.createdAt ?? now,
  }
}

export class ApiIntelligenceService implements IntelligenceService {
  /** Used solely for static report definitions and the explicitly demo-labelled scripted AI assistant. */
  private readonly staticMeta = new MockIntelligenceService()

  async listReportDefinitions(): Promise<ReportDefinition[]> {
    return this.staticMeta.listReportDefinitions()
  }

  async listReports(query: ReportQuery = {}): Promise<SupervisoryReport[]> {
    const raw = await apiFetch<unknown[]>('/api/v1/intelligence/reports')
    let rows = raw.map(mapSupervisoryReportDto)
    if (query.typeCode) rows = rows.filter((r) => r.typeCode === query.typeCode)
    if (query.status) rows = rows.filter((r) => r.status === query.status)
    if (query.period) rows = rows.filter((r) => r.period === query.period)
    if (query.search?.trim()) {
      const needle = query.search.trim().toLowerCase()
      rows = rows.filter((r) =>
        `${r.reference} ${r.title} ${r.authorName} ${r.period}`.toLowerCase().includes(needle),
      )
    }
    return rows
  }

  async getReport(idOrRef: string): Promise<SupervisoryReport | undefined> {
    const all = await this.listReports()
    return all.find((r) => r.id === idOrRef || r.reference === idOrRef)
  }

  async buildReport(input: BuildReportInput, _actor: ActorContext): Promise<SupervisoryReport> {
    const raw = await apiFetch<unknown>('/api/v1/intelligence/reports', {
      method: 'POST',
      body: JSON.stringify({
        title: input.title,
        reportType: input.typeCode,
        periodLabel: input.period,
        summary: input.dataScope || input.title,
      }),
    })
    return mapSupervisoryReportDto(raw)
  }

  async saveReportDraft(
    _idOrRef: string,
    _patch: Partial<Pick<SupervisoryReport, 'title' | 'period' | 'dataScope' | 'version'>>,
    _actor: ActorContext,
  ): Promise<SupervisoryReport | undefined> {
    throw new Error('Editing supervisory report drafts is not yet supported by the live API.')
  }

  async routeReportForReview(
    _idOrRef: string,
    _reviewerName: string | undefined,
    _actor: ActorContext,
  ): Promise<SupervisoryReport | undefined> {
    throw new Error('Routing supervisory reports for review is not yet supported by the live API.')
  }

  async requestReportChanges(
    _idOrRef: string,
    _comment: string,
    _actor: ActorContext,
  ): Promise<SupervisoryReport | undefined> {
    throw new Error('Requesting report changes is not yet supported by the live API.')
  }

  async approveReport(
    idOrRef: string,
    _comment: string | undefined,
    _actor: ActorContext,
  ): Promise<SupervisoryReport | undefined> {
    const raw = await apiFetch<unknown>(
      `/api/v1/intelligence/reports/${encodeURIComponent(idOrRef)}/publish`,
      { method: 'POST' },
    )
    return mapSupervisoryReportDto(raw)
  }

  async generateReport(idOrRef: string, actor: ActorContext): Promise<SupervisoryReport | undefined> {
    return this.approveReport(idOrRef, undefined, actor)
  }

  async addReportComment(
    _idOrRef: string,
    _text: string,
    _actor: ActorContext,
  ): Promise<SupervisoryReport | undefined> {
    throw new Error('Adding report comments is not yet supported by the live API.')
  }

  async industryOverview(): Promise<IndustryOverview> {
    const [rawSys, rawPeers] = await Promise.all([
      apiFetch<unknown>('/api/v1/intelligence/systemic-risk'),
      apiFetch<unknown[]>('/api/v1/intelligence/peer-benchmarking'),
    ])
    const sys = SystemicRiskSummaryDtoSchema.parse(rawSys)
    const peers = rawPeers.map((r) => PeerBenchmarkRowDtoSchema.parse(r))
    const totalAssets = peers.reduce((sum, p) => sum + p.totalAssetsMM, 0)
    const top4Assets = [...peers]
      .sort((a, b) => b.totalAssetsMM - a.totalAssetsMM)
      .slice(0, 4)
      .reduce((sum, p) => sum + p.totalAssetsMM, 0)
    return {
      periodLabel: 'Live Portfolio',
      institutionCount: sys.totalInstitutions,
      aggregateCarPct: 0,
      aggregateNplPct: 0,
      aggregateLcrPct: 0,
      aggregateRoaPct: 0,
      trend: [],
      riskDistribution: Object.entries(sys.riskDistribution).map(([rating, count]) => ({
        rating:
          rating === 'Critical' || rating === 'High' || rating === 'Medium' || rating === 'Low'
            ? rating
            : 'Medium',
        count,
        institutionNames: peers.filter((p) => p.riskRating === rating).map((p) => p.tradingName),
      })),
      concentrationTop4Pct: totalAssets > 0 ? Math.round((top4Assets / totalAssets) * 1000) / 10 : 0,
    }
  }

  async sectorExposures(): Promise<SectorCreditExposure[]> {
    return []
  }

  async thirdPartyExposures(): Promise<ThirdPartyExposure[]> {
    return []
  }

  async interbankExposures(): Promise<InterbankExposure[]> {
    return []
  }

  async emergingThemes(): Promise<EmergingRiskTheme[]> {
    return []
  }

  async systemicWatchlist(): Promise<SystemicRiskEntry[]> {
    return []
  }

  async scenarios(): Promise<MacroprudentialScenario[]> {
    return []
  }

  async thematicCycle(): Promise<ThematicCycle> {
    return this.staticMeta.thematicCycle()
  }

  async listIntelligenceReports(): Promise<IntelligenceReport[]> {
    return []
  }

  async generateIntelligenceReport(
    _input: GenerateIntelligenceReportInput,
    _actor: ActorContext,
  ): Promise<IntelligenceReport> {
    throw new Error('Generating intelligence briefings is not yet supported by the live API.')
  }

  async listPeerGroups(): Promise<PeerGroup[]> {
    const raw = await apiFetch<unknown[]>('/api/v1/intelligence/peer-benchmarking')
    const peers = raw.map((r) => PeerBenchmarkRowDtoSchema.parse(r))
    const byCategory = new Map<string, string[]>()
    for (const p of peers) {
      const ids = byCategory.get(p.category) ?? []
      ids.push(p.institutionId)
      byCategory.set(p.category, ids)
    }
    return Array.from(byCategory.entries()).map(([category, memberInstitutionIds]) => ({
      id: category,
      reference: `PG-${category.slice(0, 4).toUpperCase()}`,
      name: `${category} Peer Group`,
      basis: 'Category',
      description: `Live institutions in ${category}`,
      memberInstitutionIds,
    }))
  }

  async benchmarkIndicators(): Promise<BenchmarkIndicatorSpec[]> {
    return this.staticMeta.benchmarkIndicators()
  }

  async periodLabels(): Promise<string[]> {
    return ['Current']
  }

  async benchmark(
    peerGroupIdOrRef: string,
    indicatorCodes: string[],
    period = 'Current',
  ): Promise<BenchmarkComparison | undefined> {
    const groups = await this.listPeerGroups()
    const peerGroup = groups.find((g) => g.id === peerGroupIdOrRef || g.reference === peerGroupIdOrRef)
    if (!peerGroup) return undefined
    const suppressed = peerGroup.memberInstitutionIds.length < 3
    return {
      peerGroupId: peerGroup.id,
      peerGroupName: peerGroup.name,
      periodLabel: period,
      indicatorCodes,
      institutions: [],
      stats: indicatorCodes.map((code) => ({
        code,
        count: peerGroup.memberInstitutionIds.length,
        median: 0,
        q1: 0,
        q3: 0,
        min: 0,
        max: 0,
        suppressed,
      })),
      trend: {},
      confidentialityNote: suppressed
        ? 'Peer group has fewer than three members; individual figures suppressed.'
        : 'Live peer group benchmark.',
    }
  }

  // AI Assistant remains explicitly labelled Demo AI response (separate epic per WORKPLAN §6.9).
  async suggestedPrompts(): Promise<AiSuggestedPrompt[]> {
    return this.staticMeta.suggestedPrompts()
  }

  async listConversations(): Promise<AiConversation[]> {
    return this.staticMeta.listConversations()
  }

  async getConversation(id: string): Promise<AiConversation | undefined> {
    return this.staticMeta.getConversation(id)
  }

  async ask(input: AiAskInput, actor: ActorContext): Promise<AiConversation> {
    return this.staticMeta.ask(input, actor)
  }
}
