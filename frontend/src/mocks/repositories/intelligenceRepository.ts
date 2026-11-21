/**
 * Mock intelligence & reporting repository (Spec §13, §17.4, Phase 5B).
 * Owns the mutable prototype-session state for:
 * - supervisory reports (§13.1): builder output, review lifecycle ending in
 *   the honestly-labelled 'Generated (demo)' state, comments;
 * - intelligence reports (§13.2): draft generation for Journey E step 6;
 * - the AI supervisory assistant (§13.4): session-only conversations built
 *   from SCRIPTED responses — there is NO real AI and NO real retrieval.
 * Industry aggregates (§13.2) and benchmarking statistics (§13.3) are
 * DERIVED here from the existing institution snapshots — one story-world,
 * no parallel figures. Role gating lives in the service layer (Spec §19).
 */
import {
  AI_CONVERSATIONS,
  AI_DEMO_LABEL,
  AI_DISCLAIMER,
  AI_RESPONSE_SCRIPTS,
  INTELLIGENCE_REPORTS,
  MACROPRUDENTIAL_SCENARIOS,
  PEER_GROUPS,
  REPORT_DEFINITIONS,
  REPORT_DEFINITION_BY_CODE,
  SECTOR_EXPOSURES,
  SUPERVISORY_REPORTS,
  SYSTEMIC_RISK_WATCHLIST,
  THEMATIC_CYCLE,
  THIRD_PARTY_EXPOSURES,
  INTERBANK_EXPOSURES,
  EMERGING_THEMES,
  resolveStoryLink,
} from '@/mocks/fixtures/intelligence.fixture'
import { FINANCIAL_SNAPSHOTS, INSTITUTIONS } from '@/mocks/fixtures/institutions.fixture'
import { DEMO_ROLE_LABELS } from '@/types/auth'
import type { ActorContext } from '@/types/common'
import type { FinancialSnapshot, Institution } from '@/types/institution'
import type {
  AiCapability,
  AiContextSelection,
  AiConversation,
  AiMessage,
  BenchmarkComparison,
  BenchmarkIndicatorSpec,
  BenchmarkIndicatorStats,
  GenerateIntelligenceReportInput,
  IndustryOverview,
  IndustryTrendPoint,
  IntelligenceReport,
  ReportApprovalEvent,
  BuildReportInput,
  SupervisoryReport,
} from '@/types/intelligence'

const nowIso = (): string => new Date().toISOString()

const eventId = (prefix: string): string =>
  `${prefix}-${Date.now().toString(16)}-${Math.floor(Math.random() * 1e6).toString(16)}`

const roleLabel = (actor: ActorContext): string => DEMO_ROLE_LABELS[actor.actorRole]

// ---------------------------------------------------------------------------
// Mutable stores (seeded from fixtures; reset truncates to the seeds)
// ---------------------------------------------------------------------------

const cloneReport = (r: SupervisoryReport): SupervisoryReport => ({
  ...r,
  sections: r.sections.map((s) => ({ ...s })),
  sourceRefs: r.sourceRefs.map((s) => ({ ...s })),
  approvalTrail: r.approvalTrail.map((e) => ({ ...e })),
  comments: r.comments.map((c) => ({ ...c })),
})

const cloneIntelReport = (r: IntelligenceReport): IntelligenceReport => ({
  ...r,
  highlights: [...r.highlights],
  sourceLinks: r.sourceLinks.map((s) => ({ ...s })),
})

const cloneConversation = (c: AiConversation): AiConversation => ({
  ...c,
  messages: c.messages.map((m) => ({ ...m, sources: m.sources?.map((s) => ({ ...s })) })),
})

let reportRecords: SupervisoryReport[] = SUPERVISORY_REPORTS.map(cloneReport)
let intelReportRecords: IntelligenceReport[] = INTELLIGENCE_REPORTS.map(cloneIntelReport)
let conversationRecords: AiConversation[] = AI_CONVERSATIONS.map(cloneConversation)

const SEED_REPORT_COUNT = SUPERVISORY_REPORTS.length
const SEED_INTEL_REPORT_COUNT = INTELLIGENCE_REPORTS.length
const SEED_CONVERSATION_COUNT = AI_CONVERSATIONS.length

// ---------------------------------------------------------------------------
// §13.1 Supervisory reports
// ---------------------------------------------------------------------------

const reportByIdOrRef = (idOrRef: string): SupervisoryReport | undefined =>
  reportRecords.find((r) => r.id === idOrRef || r.reference === idOrRef)

const nextReportReference = (): string => {
  const year = new Date().getFullYear()
  const nums = reportRecords
    .filter((r) => r.reference.startsWith(`RPT-${year}-`))
    .map((r) => Number(r.reference.split('-')[2]))
    .filter((n) => !Number.isNaN(n))
  const seq = (nums.length > 0 ? Math.max(...nums) : 0) + 1
  return `RPT-${year}-${String(seq).padStart(3, '0')}`
}

const trail = (
  actor: ActorContext,
  action: ReportApprovalEvent['action'],
  comment?: string,
): ReportApprovalEvent => ({
  id: eventId('rpt-ev'),
  at: nowIso(),
  actorName: actor.actorName,
  actorRoleLabel: roleLabel(actor),
  action,
  comment,
})

const touch = (r: SupervisoryReport): void => {
  r.updatedAt = nowIso()
}

// ---------------------------------------------------------------------------
// §13.2 Derived industry aggregates (from the EXISTING snapshots)
// ---------------------------------------------------------------------------

/** Unique period labels in chronological order (from the shared snapshots). */
export const periodLabels = (): string[] => {
  const seen = new Map<string, string>()
  FINANCIAL_SNAPSHOTS.forEach((s) => seen.set(s.periodEnd, s.periodLabel))
  return [...seen.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([, label]) => label)
}

const snapshotsForPeriod = (periodLabel: string): FinancialSnapshot[] =>
  FINANCIAL_SNAPSHOTS.filter((s) => s.periodLabel === periodLabel)

const weighted = (snaps: FinancialSnapshot[], pick: (s: FinancialSnapshot) => number): number => {
  const totalAssets = snaps.reduce((sum, s) => sum + Number(s.totalAssetsMM), 0)
  if (totalAssets === 0) return 0
  const w = snaps.reduce((sum, s) => sum + pick(s) * Number(s.totalAssetsMM), 0)
  return Number((w / totalAssets).toFixed(1))
}

// ---------------------------------------------------------------------------
// §13.3 Benchmarking helpers
// ---------------------------------------------------------------------------

export const BENCHMARK_INDICATORS: BenchmarkIndicatorSpec[] = [
  { code: 'CAR', label: 'Capital adequacy ratio', unit: '%', higherIsBetter: true, description: 'Asset-weighted regulatory capital / risk-weighted assets (demo definition).' },
  { code: 'NPL', label: 'Non-performing loans', unit: '%', higherIsBetter: false, description: 'Gross NPLs / gross loans (demo definition).' },
  { code: 'LCR', label: 'Liquidity coverage ratio', unit: '%', higherIsBetter: true, description: 'HQLA / 30-day net outflows (demo definition).' },
  { code: 'ROA', label: 'Return on assets', unit: '%', higherIsBetter: true, description: 'Net profit / total assets (demo definition).' },
  { code: 'ROE', label: 'Return on equity', unit: '%', higherIsBetter: true, description: 'Net profit / total equity proxy (demo definition).' },
  { code: 'ASSETS', label: 'Total assets', unit: 'MRD m', higherIsBetter: false, description: 'Balance-sheet size in demo MRD millions.' },
]

const indicatorValue = (s: FinancialSnapshot, code: string): number => {
  switch (code) {
    case 'CAR': return s.capitalAdequacyPct
    case 'NPL': return s.nplPct
    case 'LCR': return s.liquidityRatioPct
    case 'ROA': return s.roaPct
    case 'ROE': return s.roePct
    case 'ASSETS': return Number(Number(s.totalAssetsMM).toFixed(1))
    default: return 0
  }
}

const median = (values: number[]): number => {
  const v = [...values].sort((a, b) => a - b)
  const mid = Math.floor(v.length / 2)
  return v.length % 2 === 0 ? Number(((v[mid - 1] + v[mid]) / 2).toFixed(1)) : v[mid]
}

const quartiles = (values: number[]): { q1: number; median: number; q3: number } => {
  const v = [...values].sort((a, b) => a - b)
  const mid = Math.floor(v.length / 2)
  const lower = v.slice(0, mid)
  const upper = v.length % 2 === 0 ? v.slice(mid) : v.slice(mid + 1)
  return { q1: median(lower.length > 0 ? lower : v), median: median(v), q3: median(upper.length > 0 ? upper : v) }
}

const institutionById = (id: string): Institution | undefined =>
  INSTITUTIONS.find((i) => i.id === id)

// ---------------------------------------------------------------------------
// §13.4 AI scripted-response interpolation
// ---------------------------------------------------------------------------

const interpolate = (text: string, ctx: AiContextSelection): string => {
  const instName = ctx.institutionId
    ? institutionById(ctx.institutionId)?.tradingName ?? 'the demo portfolio'
    : 'the demo portfolio'
  return text
    .replaceAll('{institution}', instName)
    .replaceAll('{period}', ctx.period ?? 'Q4 2026')
}

// ---------------------------------------------------------------------------
// Repository API
// ---------------------------------------------------------------------------

export const intelligenceRepository = {
  // -- §13.1 reports ----------------------------------------------------------

  listReportDefinitions() {
    return REPORT_DEFINITIONS
  },

  getReportDefinition(code: string) {
    return REPORT_DEFINITION_BY_CODE[code]
  },

  listReports(): SupervisoryReport[] {
    return reportRecords.map(cloneReport)
  },

  getReport(idOrRef: string): SupervisoryReport | undefined {
    const r = reportByIdOrRef(idOrRef)
    return r ? cloneReport(r) : undefined
  },

  buildReport(input: BuildReportInput, actor: ActorContext): SupervisoryReport {
    const def = REPORT_DEFINITION_BY_CODE[input.typeCode]
    if (!def) throw new Error(`Unknown demo report type: ${input.typeCode}`)
    const created: SupervisoryReport = {
      id: eventId('rpt'),
      reference: nextReportReference(),
      typeCode: def.code,
      typeName: def.name,
      title: input.title,
      institutionId: input.institutionId,
      portfolio: input.portfolio,
      period: input.period,
      status: 'Draft',
      version: 'v0.1',
      authorName: actor.actorName,
      dataScope: input.dataScope,
      sections: def.defaultSections.filter((s) => input.sectionKeys.includes(s.key)),
      sourceRefs: (input.sourceRefs ?? []).map((s) => ({
        ...s,
        id: eventId('rpt-src'),
        link: s.link ?? resolveStoryLink(s.kind, s.ref),
      })),
      approvalTrail: [trail(actor, 'Created', 'Built with the report builder (demo draft).')],
      comments: [],
      createdAt: nowIso(),
      updatedAt: nowIso(),
    }
    reportRecords = [created, ...reportRecords]
    return cloneReport(created)
  },

  saveReportDraft(idOrRef: string, patch: Partial<Pick<SupervisoryReport, 'title' | 'period' | 'dataScope' | 'version'>>, actor: ActorContext): SupervisoryReport | undefined {
    const r = reportByIdOrRef(idOrRef)
    if (!r || (r.status !== 'Draft' && r.status !== 'Returned')) return undefined
    Object.assign(r, patch)
    r.approvalTrail.push(trail(actor, 'Saved'))
    touch(r)
    return cloneReport(r)
  },

  routeReportForReview(idOrRef: string, reviewerName: string | undefined, actor: ActorContext): SupervisoryReport | undefined {
    const r = reportByIdOrRef(idOrRef)
    if (!r || (r.status !== 'Draft' && r.status !== 'Returned')) return undefined
    r.status = 'In Review'
    if (reviewerName) r.reviewerName = reviewerName
    r.approvalTrail.push(trail(actor, 'Routed for review', reviewerName ? `Reviewer: ${reviewerName}` : undefined))
    touch(r)
    return cloneReport(r)
  },

  /** Reviewer decision: 'Changes requested' returns the report to the author. */
  requestReportChanges(idOrRef: string, comment: string, actor: ActorContext): SupervisoryReport | undefined {
    const r = reportByIdOrRef(idOrRef)
    if (!r || r.status !== 'In Review') return undefined
    r.status = 'Returned'
    r.approvalTrail.push(trail(actor, 'Changes requested', comment))
    if (comment) r.comments.push({ id: eventId('rpt-cmt'), at: nowIso(), authorName: actor.actorName, text: comment })
    touch(r)
    return cloneReport(r)
  },

  /** Approval-tier decision (Spec §19 — approval tier only approves). */
  approveReport(idOrRef: string, comment: string | undefined, actor: ActorContext): SupervisoryReport | undefined {
    const r = reportByIdOrRef(idOrRef)
    if (!r || r.status !== 'In Review') return undefined
    r.status = 'Approved'
    r.approvalTrail.push(trail(actor, 'Approved', comment))
    touch(r)
    return cloneReport(r)
  },

  /** Simulated export/print run (§17.4) — the terminal honest state. */
  generateReport(idOrRef: string, actor: ActorContext): SupervisoryReport | undefined {
    const r = reportByIdOrRef(idOrRef)
    if (!r || r.status !== 'Approved') return undefined
    r.status = 'Generated (demo)'
    r.generatedAt = nowIso()
    r.generatedByName = actor.actorName
    r.generationNote =
      'Generated (demo): the export/print run is a prototype SIMULATION (§17.4). No real report file was produced, distributed or stored beyond this browser session.'
    r.approvalTrail.push(trail(actor, 'Generated (demo)', 'Simulated export run in the prototype session — no real document was produced or distributed.'))
    touch(r)
    return cloneReport(r)
  },

  addReportComment(idOrRef: string, text: string, actor: ActorContext): SupervisoryReport | undefined {
    const r = reportByIdOrRef(idOrRef)
    if (!r) return undefined
    r.comments.push({ id: eventId('rpt-cmt'), at: nowIso(), authorName: actor.actorName, text })
    touch(r)
    return cloneReport(r)
  },

  // -- §13.2 industry intelligence (derived + seeded) --------------------------

  industryOverview(): IndustryOverview {
    const labels = periodLabels()
    const trend: IndustryTrendPoint[] = labels.map((label) => {
      const snaps = snapshotsForPeriod(label)
      return {
        periodEnd: snaps[0]?.periodEnd ?? '',
        periodLabel: label,
        capitalAdequacyPct: weighted(snaps, (s) => s.capitalAdequacyPct),
        nplPct: weighted(snaps, (s) => s.nplPct),
        liquidityRatioPct: weighted(snaps, (s) => s.liquidityRatioPct),
        roaPct: weighted(snaps, (s) => s.roaPct),
        institutionCount: snaps.length,
      }
    })
    const latestLabel = labels[labels.length - 1] ?? ''
    const latest = snapshotsForPeriod(latestLabel)
    const latestPoint = trend[trend.length - 1]
    const assets = latest.map((s) => Number(s.totalAssetsMM)).sort((a, b) => b - a)
    const totalAssets = assets.reduce((sum, v) => sum + v, 0)
    const top4 = assets.slice(0, 4).reduce((sum, v) => sum + v, 0)
    const ratings: IndustryOverview['riskDistribution'] = (['Critical', 'High', 'Medium', 'Low'] as const).map((rating) => {
      const names = INSTITUTIONS.filter((i) => i.riskRating === rating).map((i) => i.tradingName)
      return { rating, count: names.length, institutionNames: names }
    })
    return {
      periodLabel: latestLabel,
      institutionCount: INSTITUTIONS.length,
      aggregateCarPct: latestPoint?.capitalAdequacyPct ?? 0,
      aggregateNplPct: latestPoint?.nplPct ?? 0,
      aggregateLcrPct: latestPoint?.liquidityRatioPct ?? 0,
      aggregateRoaPct: latestPoint?.roaPct ?? 0,
      trend,
      riskDistribution: ratings,
      concentrationTop4Pct: totalAssets > 0 ? Number(((top4 / totalAssets) * 100).toFixed(1)) : 0,
    }
  },

  sectorExposures() {
    return SECTOR_EXPOSURES.map((s) => ({ ...s, relatedRefs: [...s.relatedRefs] }))
  },

  thirdPartyExposures() {
    return THIRD_PARTY_EXPOSURES.map((t) => ({ ...t, dependentInstitutionIds: [...t.dependentInstitutionIds] }))
  },

  interbankExposures() {
    return INTERBANK_EXPOSURES.map((e) => ({ ...e }))
  },

  emergingThemes() {
    return EMERGING_THEMES.map((t) => ({ ...t, relatedRefs: [...t.relatedRefs], sourceLinks: t.sourceLinks.map((s) => ({ ...s })) }))
  },

  systemicWatchlist() {
    return SYSTEMIC_RISK_WATCHLIST.map((s) => ({
      ...s,
      indicators: [...s.indicators],
      relatedRefs: [...s.relatedRefs],
      sourceLinks: s.sourceLinks.map((l) => ({ ...l })),
    }))
  },

  scenarios() {
    return MACROPRUDENTIAL_SCENARIOS.map((s) => ({
      ...s,
      assumptions: [...s.assumptions],
      impacts: s.impacts.map((i) => ({ ...i })),
      relatedRefs: [...s.relatedRefs],
      sourceLinks: s.sourceLinks.map((l) => ({ ...l })),
    }))
  },

  thematicCycle() {
    return { ...THEMATIC_CYCLE, themes: [...THEMATIC_CYCLE.themes], sourceLinks: THEMATIC_CYCLE.sourceLinks.map((s) => ({ ...s })) }
  },

  listIntelligenceReports(): IntelligenceReport[] {
    return intelReportRecords.map(cloneIntelReport)
  },

  getIntelligenceReport(idOrRef: string): IntelligenceReport | undefined {
    const r = intelReportRecords.find((x) => x.id === idOrRef || x.reference === idOrRef)
    return r ? cloneIntelReport(r) : undefined
  },

  /** Journey E step 6 — simulated draft generation (honesty-labelled). */
  generateIntelligenceReport(input: GenerateIntelligenceReportInput, actor: ActorContext): IntelligenceReport {
    const year = new Date().getFullYear()
    const nums = intelReportRecords
      .filter((r) => r.reference.startsWith(`IR-${year}-`))
      .map((r) => Number(r.reference.split('-')[2]))
      .filter((n) => !Number.isNaN(n))
    const seq = (nums.length > 0 ? Math.max(...nums) : 0) + 1
    const cycleLinks = input.thematicCycleRef === THEMATIC_CYCLE.reference
      ? THEMATIC_CYCLE.sourceLinks.slice(0, 6).map((s) => ({ ...s }))
      : []
    const created: IntelligenceReport = {
      id: eventId('ir'),
      reference: `IR-${year}-${String(seq).padStart(3, '0')}`,
      title: input.title,
      theme: input.theme,
      period: input.period,
      status: 'Draft',
      summary: input.summary,
      highlights: input.thematicCycleRef === THEMATIC_CYCLE.reference ? [...THEMATIC_CYCLE.themes] : [],
      sourceLinks: input.thematicCycleRef
        ? [
            {
              id: eventId('ir-src'),
              kind: 'thematic-cycle' as const,
              ref: input.thematicCycleRef,
              label: THEMATIC_CYCLE.title,
              link: resolveStoryLink('thematic-cycle', input.thematicCycleRef),
            },
            ...cycleLinks,
          ]
        : [],
      generatedByName: actor.actorName,
      generatedAt: nowIso(),
      generationNote:
        'Draft generated in the prototype session (demo): the generation is SIMULATED from the demo story-world anchors — no real analysis was performed and nothing was distributed (§17.4).',
      createdAt: nowIso(),
    }
    intelReportRecords = [created, ...intelReportRecords]
    return cloneIntelReport(created)
  },

  // -- §13.3 peer benchmarking (derived from the shared snapshots) --------------

  listPeerGroups() {
    return PEER_GROUPS.map((g) => ({ ...g, memberInstitutionIds: [...g.memberInstitutionIds] }))
  },

  getPeerGroup(idOrRef: string) {
    const g = PEER_GROUPS.find((x) => x.id === idOrRef || x.reference === idOrRef)
    return g ? { ...g, memberInstitutionIds: [...g.memberInstitutionIds] } : undefined
  },

  benchmarkIndicators() {
    return BENCHMARK_INDICATORS
  },

  /** Compute a comparison for a peer group at a period. Confidentiality
   *  (§13.3): groups smaller than three members mask institution names and
   *  suppress distribution statistics. */
  benchmark(peerGroupId: string, indicatorCodes: string[], period: string): BenchmarkComparison | undefined {
    const group = PEER_GROUPS.find((g) => g.id === peerGroupId || g.reference === peerGroupId)
    if (!group) return undefined
    const periodLabel = period || periodLabels()[periodLabels().length - 1]
    const snaps = snapshotsForPeriod(periodLabel)
    const smallGroup = group.memberInstitutionIds.length < 3
    const letters = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H']
    const institutions = group.memberInstitutionIds.map((id, idx) => {
      const inst = institutionById(id)
      const snap = snaps.find((s) => s.institutionId === id)
      const values: Record<string, number> = {}
      indicatorCodes.forEach((code) => {
        values[code] = snap ? indicatorValue(snap, code) : 0
      })
      return {
        institutionId: id,
        displayName: smallGroup ? `Institution ${letters[idx] ?? idx + 1} (masked)` : (inst?.tradingName ?? 'Unknown'),
        suppressed: smallGroup,
        values,
      }
    })
    const stats: BenchmarkIndicatorStats[] = indicatorCodes.map((code) => {
      const values = institutions.map((i) => i.values[code] ?? 0)
      const q = quartiles(values)
      return {
        code,
        count: values.length,
        median: q.median,
        q1: q.q1,
        q3: q.q3,
        min: Number(Math.min(...values).toFixed(1)),
        max: Number(Math.max(...values).toFixed(1)),
        // Distribution statistics need at least three observations (§13.3).
        suppressed: smallGroup,
      }
    })
    const trend: BenchmarkComparison['trend'] = {}
    indicatorCodes.forEach((code) => {
      trend[code] = periodLabels().map((label) => {
        const labelSnaps = snapshotsForPeriod(label).filter((s) => group.memberInstitutionIds.includes(s.institutionId))
        return { periodLabel: label, median: median(labelSnaps.map((s) => indicatorValue(s, code))) }
      })
    })
    return {
      peerGroupId: group.id,
      peerGroupName: group.name,
      periodLabel,
      indicatorCodes,
      institutions,
      stats,
      trend,
      confidentialityNote: smallGroup
        ? 'Confidentiality protection (§13.3): this peer group has fewer than three members, so institution names are masked and distribution statistics are suppressed — aggregate views must not expose identifiable institution data.'
        : 'Confidentiality protection (§13.3) applies to groups under three members; this group publishes named comparisons for authorised supervisor roles only (demo).',
    }
  },

  // -- §13.4 AI supervisory assistant (scripted; session-only) ------------------

  listConversations(): AiConversation[] {
    return conversationRecords.map(cloneConversation)
  },

  getConversation(id: string): AiConversation | undefined {
    const c = conversationRecords.find((x) => x.id === id)
    return c ? cloneConversation(c) : undefined
  },

  /** Append a user prompt and the SCRIPTED assistant response. No real AI,
   *  no real retrieval — the response text is canned demo content and every
   *  assistant message carries the permanent 'Demo AI response' label. */
  ask(conversationId: string | undefined, capability: AiCapability, promptText: string, context: AiContextSelection, actor: ActorContext): AiConversation {
    const capabilityLabels: Record<AiCapability, string> = {
      'summarise-framework': 'Summarise a regulatory framework',
      'draft-examination-programme': 'Draft an examination programme',
      'analyse-prudential-trends': 'Analyse sample prudential trends',
      'explain-alert': 'Explain an early warning alert',
      'draft-finding': 'Draft a finding from supplied evidence',
      'summarise-examination': 'Summarise examination results',
      'review-remediation-evidence': 'Review remediation evidence',
    }
    let conversation = conversationId ? conversationRecords.find((c) => c.id === conversationId) : undefined
    if (!conversation) {
      conversation = {
        id: eventId('ai'),
        title: `${capabilityLabels[capability]} — ${promptText.slice(0, 40)}${promptText.length > 40 ? '…' : ''}`,
        createdAt: nowIso(),
        userName: actor.actorName,
        institutionId: context.institutionId,
        examinationRef: context.recordRef && context.recordRef.startsWith('EXM-') ? context.recordRef : undefined,
        subject: capabilityLabels[capability],
        messages: [],
        sessionCreated: true,
      }
      conversationRecords = [conversation, ...conversationRecords]
    }
    const script = AI_RESPONSE_SCRIPTS[capability]
    const userMessage: AiMessage = {
      id: eventId('ai-msg'),
      role: 'user',
      content: promptText,
      at: nowIso(),
      userName: actor.actorName,
    }
    const assistantMessage: AiMessage = {
      id: eventId('ai-msg'),
      role: 'assistant',
      content: interpolate(script.content, context),
      at: nowIso(),
      demoAiLabel: AI_DEMO_LABEL,
      disclaimer: AI_DISCLAIMER,
      capability,
      draftAnalysis: script.draftAnalysis ? interpolate(script.draftAnalysis, context) : undefined,
      sources: script.sources.map((s) => ({
        id: eventId('ai-src'),
        kind: s.kind,
        ref: s.ref,
        label: s.label,
        link: resolveStoryLink(s.kind, s.ref),
        note: 'Simulated retrieval — demo record; no real search or model inference was performed.',
      })),
    }
    conversation.messages.push(userMessage, assistantMessage)
    if (context.institutionId && !conversation.institutionId) conversation.institutionId = context.institutionId
    return cloneConversation(conversation)
  },

  // -- Reset (§17.4) ------------------------------------------------------------

  reset(): void {
    reportRecords = SUPERVISORY_REPORTS.slice(0, SEED_REPORT_COUNT).map(cloneReport)
    intelReportRecords = INTELLIGENCE_REPORTS.slice(0, SEED_INTEL_REPORT_COUNT).map(cloneIntelReport)
    conversationRecords = AI_CONVERSATIONS.slice(0, SEED_CONVERSATION_COUNT).map(cloneConversation)
  },
}
