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
  SectorCreditExposure,
  SupervisoryReport,
  SystemicRiskEntry,
  ThematicCycle,
  ThirdPartyExposure,
} from '@/types/intelligence'

/**
 * Intelligence & reporting contract (Spec §13, §18.3, Phase 5B):
 * supervisory reports (§13.1), industry intelligence (§13.2), peer
 * benchmarking (§13.3) and the AI supervisory assistant (§13.4).
 *
 * HARD RULES (Spec §17.4, §13.4):
 * - The AI assistant is SCRIPTED — no real model, no real retrieval. Every
 *   assistant message permanently carries the 'Demo AI response' label and
 *   disclaimer; conversations live only in the prototype session.
 * - Report generation/issuance is simulated; the terminal state is the
 *   honest 'Generated (demo)' (same shape as the specialist 'Issued (demo)').
 * - Approval is reserved for the approval tier (`approve-reports`); the
 *   review tier may request changes but never approve (§19).
 * - Institution roles are refused every mutation (`assertRegulator`).
 * - All industry/benchmark/systemic figures are illustrative demo data
 *   derived from the ONE story-world snapshots; §13.3 suppresses
 *   identifiable data for peer groups under three members.
 */

export interface ReportQuery {
  institutionId?: string
  typeCode?: string
  status?: string
  period?: string
  search?: string
}

export interface IntelligenceService {
  // -- §13.1 Supervisory reports ------------------------------------------------
  listReportDefinitions(): Promise<ReportDefinition[]>
  listReports(query?: ReportQuery): Promise<SupervisoryReport[]>
  /** Accepts a UUID id or an RPT-… reference. */
  getReport(idOrRef: string): Promise<SupervisoryReport | undefined>
  buildReport(input: BuildReportInput, actor: ActorContext): Promise<SupervisoryReport>
  saveReportDraft(
    idOrRef: string,
    patch: Partial<Pick<SupervisoryReport, 'title' | 'period' | 'dataScope' | 'version'>>,
    actor: ActorContext,
  ): Promise<SupervisoryReport | undefined>
  routeReportForReview(idOrRef: string, reviewerName: string | undefined, actor: ActorContext): Promise<SupervisoryReport | undefined>
  /** Review tier: request changes (never approves — §19). */
  requestReportChanges(idOrRef: string, comment: string, actor: ActorContext): Promise<SupervisoryReport | undefined>
  /** Approval tier only. */
  approveReport(idOrRef: string, comment: string | undefined, actor: ActorContext): Promise<SupervisoryReport | undefined>
  /** Simulated export/print run — approval tier only; ends 'Generated (demo)'. */
  generateReport(idOrRef: string, actor: ActorContext): Promise<SupervisoryReport | undefined>
  addReportComment(idOrRef: string, text: string, actor: ActorContext): Promise<SupervisoryReport | undefined>

  // -- §13.2 Industry intelligence ----------------------------------------------
  industryOverview(): Promise<IndustryOverview>
  sectorExposures(): Promise<SectorCreditExposure[]>
  thirdPartyExposures(): Promise<ThirdPartyExposure[]>
  interbankExposures(): Promise<InterbankExposure[]>
  emergingThemes(): Promise<EmergingRiskTheme[]>
  systemicWatchlist(): Promise<SystemicRiskEntry[]>
  scenarios(): Promise<MacroprudentialScenario[]>
  thematicCycle(): Promise<ThematicCycle>
  listIntelligenceReports(): Promise<IntelligenceReport[]>
  /** Journey E step 6 — simulated draft generation, honesty-labelled. */
  generateIntelligenceReport(input: GenerateIntelligenceReportInput, actor: ActorContext): Promise<IntelligenceReport>

  // -- §13.3 Peer benchmarking ---------------------------------------------------
  listPeerGroups(): Promise<PeerGroup[]>
  benchmarkIndicators(): Promise<BenchmarkIndicatorSpec[]>
  periodLabels(): Promise<string[]>
  benchmark(peerGroupIdOrRef: string, indicatorCodes: string[], period?: string): Promise<BenchmarkComparison | undefined>

  // -- §13.4 AI supervisory assistant ---------------------------------------------
  suggestedPrompts(): Promise<AiSuggestedPrompt[]>
  /** History page (§13.4): title, date, user, linked institution/examination. */
  listConversations(): Promise<AiConversation[]>
  getConversation(id: string): Promise<AiConversation | undefined>
  /** Scripted response; every assistant message is labelled 'Demo AI response'. */
  ask(input: AiAskInput, actor: ActorContext): Promise<AiConversation>
}
