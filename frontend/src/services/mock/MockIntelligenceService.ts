import { USE_LIVE_API } from '@/services/api/apiClient'
import { createApiIntelligenceService } from '@/services/api/ApiIntelligenceService'
import { intelligenceRepository, periodLabels } from '@/mocks/repositories/intelligenceRepository'
import { notificationRepository } from '@/mocks/repositories/notificationRepository'
import { AI_SUGGESTED_PROMPTS } from '@/mocks/fixtures/intelligence.fixture'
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
import type { IntelligenceService, ReportQuery } from '@/services/contracts/IntelligenceService'
import { assertRegulator } from '@/services/mock/gating'
import { latency } from '@/services/mock/latency'

/**
 * Mock intelligence & reporting service (Spec §13, §19, Phase 5B). Gating:
 * - `manage-reports` — build/save/route supervisory reports, comment, and
 *   generate draft intelligence reports (analyst/review tiers and above).
 * - `review-reports` — request changes on a report in review (review tier);
 *   the review tier NEVER approves (§19 canApprove = false).
 * - `approve-reports` — approval tier only: approve reports and run the
 *   simulated export/generation ('Generated (demo)', §17.4 honesty).
 * - `use-ai-assistant` — regulator roles; the assistant itself is scripted
 *   demo text with the permanent 'Demo AI response' label (§13.4).
 * Institution roles are refused every mutation (assertRegulator).
 */
export class MockIntelligenceService implements IntelligenceService {
  // -- §13.1 Supervisory reports ------------------------------------------------

  async listReportDefinitions(): Promise<ReportDefinition[]> {
    await latency()
    return intelligenceRepository.listReportDefinitions()
  }

  async listReports(query: ReportQuery = {}): Promise<SupervisoryReport[]> {
    await latency()
    const search = query.search?.trim().toLowerCase()
    return intelligenceRepository
      .listReports()
      .filter((r) => !query.institutionId || r.institutionId === query.institutionId)
      .filter((r) => !query.typeCode || r.typeCode === query.typeCode)
      .filter((r) => !query.status || r.status === query.status)
      .filter((r) => !query.period || r.period === query.period)
      .filter((r) => !search || `${r.reference} ${r.title} ${r.typeName} ${r.authorName}`.toLowerCase().includes(search))
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
  }

  async getReport(idOrRef: string): Promise<SupervisoryReport | undefined> {
    await latency()
    return intelligenceRepository.getReport(idOrRef)
  }

  async buildReport(input: BuildReportInput, actor: ActorContext): Promise<SupervisoryReport> {
    assertRegulator(actor, 'manage-reports')
    await latency()
    const created = intelligenceRepository.buildReport(input, actor)
    notificationRepository.push({
      category: 'system',
      severity: 'info',
      title: `Report ${created.reference} drafted (demo)`,
      body: `${created.title} — saved in the prototype session; nothing real is generated or distributed.`,
      link: `/app/reports?report=${encodeURIComponent(created.reference)}`,
    })
    return created
  }

  async saveReportDraft(
    idOrRef: string,
    patch: Partial<Pick<SupervisoryReport, 'title' | 'period' | 'dataScope' | 'version'>>,
    actor: ActorContext,
  ): Promise<SupervisoryReport | undefined> {
    assertRegulator(actor, 'manage-reports')
    await latency()
    return intelligenceRepository.saveReportDraft(idOrRef, patch, actor)
  }

  async routeReportForReview(idOrRef: string, reviewerName: string | undefined, actor: ActorContext): Promise<SupervisoryReport | undefined> {
    assertRegulator(actor, 'manage-reports')
    await latency()
    const updated = intelligenceRepository.routeReportForReview(idOrRef, reviewerName, actor)
    if (updated) {
      notificationRepository.push({
        category: 'review-required',
        severity: 'info',
        title: `${updated.reference} routed for review`,
        body: `${updated.title}${reviewerName ? ` — reviewer ${reviewerName}` : ''} (demo notification).`,
        link: `/app/reports?report=${encodeURIComponent(updated.reference)}`,
      })
    }
    return updated
  }

  async requestReportChanges(idOrRef: string, comment: string, actor: ActorContext): Promise<SupervisoryReport | undefined> {
    // Review tier — may request changes but NEVER approves (§19).
    assertRegulator(actor, 'review-reports')
    await latency()
    const updated = intelligenceRepository.requestReportChanges(idOrRef, comment, actor)
    if (updated) {
      notificationRepository.push({
        category: 'review-required',
        severity: 'warning',
        title: `${updated.reference} returned for changes`,
        body: `${comment} (demo notification).`,
        link: `/app/reports?report=${encodeURIComponent(updated.reference)}`,
      })
    }
    return updated
  }

  async approveReport(idOrRef: string, comment: string | undefined, actor: ActorContext): Promise<SupervisoryReport | undefined> {
    // HARD RULE — approval is reserved for the approval tier (§19).
    assertRegulator(actor, 'approve-reports')
    await latency()
    const updated = intelligenceRepository.approveReport(idOrRef, comment, actor)
    if (updated) {
      notificationRepository.push({
        category: 'approval-required',
        severity: 'info',
        title: `${updated.reference} approved (demo)`,
        body: `${updated.title} — approved by ${actor.actorName}; ready for the simulated export run (demo notification).`,
        link: `/app/reports?report=${encodeURIComponent(updated.reference)}`,
      })
    }
    return updated
  }

  async generateReport(idOrRef: string, actor: ActorContext): Promise<SupervisoryReport | undefined> {
    // Simulated export/print run (§17.4) — approval tier only, honest state.
    assertRegulator(actor, 'approve-reports')
    await latency()
    const updated = intelligenceRepository.generateReport(idOrRef, actor)
    if (updated) {
      notificationRepository.push({
        category: 'system',
        severity: 'info',
        title: `${updated.reference} generated (demo)`,
        body: 'The export/print run is a prototype SIMULATION — no real report file was produced or distributed.',
        link: `/app/reports?report=${encodeURIComponent(updated.reference)}`,
      })
    }
    return updated
  }

  async addReportComment(idOrRef: string, text: string, actor: ActorContext): Promise<SupervisoryReport | undefined> {
    assertRegulator(actor, 'manage-reports')
    await latency()
    return intelligenceRepository.addReportComment(idOrRef, text, actor)
  }

  // -- §13.2 Industry intelligence ----------------------------------------------

  async industryOverview(): Promise<IndustryOverview> {
    await latency()
    return intelligenceRepository.industryOverview()
  }

  async sectorExposures(): Promise<SectorCreditExposure[]> {
    await latency()
    return intelligenceRepository.sectorExposures()
  }

  async thirdPartyExposures(): Promise<ThirdPartyExposure[]> {
    await latency()
    return intelligenceRepository.thirdPartyExposures()
  }

  async interbankExposures(): Promise<InterbankExposure[]> {
    await latency()
    return intelligenceRepository.interbankExposures()
  }

  async emergingThemes(): Promise<EmergingRiskTheme[]> {
    await latency()
    return intelligenceRepository.emergingThemes()
  }

  async systemicWatchlist(): Promise<SystemicRiskEntry[]> {
    await latency()
    return intelligenceRepository.systemicWatchlist()
  }

  async scenarios(): Promise<MacroprudentialScenario[]> {
    await latency()
    return intelligenceRepository.scenarios()
  }

  async thematicCycle(): Promise<ThematicCycle> {
    await latency()
    return intelligenceRepository.thematicCycle()
  }

  async listIntelligenceReports(): Promise<IntelligenceReport[]> {
    await latency()
    return intelligenceRepository.listIntelligenceReports()
  }

  async generateIntelligenceReport(input: GenerateIntelligenceReportInput, actor: ActorContext): Promise<IntelligenceReport> {
    assertRegulator(actor, 'manage-reports')
    await latency()
    const created = intelligenceRepository.generateIntelligenceReport(input, actor)
    notificationRepository.push({
      category: 'system',
      severity: 'info',
      title: `${created.reference} draft generated (demo)`,
      body: 'Simulated intelligence-report generation from the demo story-world anchors — no real analysis performed (demo notification).',
      link: `/app/intelligence?tab=intelligence-reports&ir=${encodeURIComponent(created.reference)}`,
    })
    return created
  }

  // -- §13.3 Peer benchmarking ---------------------------------------------------

  async listPeerGroups(): Promise<PeerGroup[]> {
    await latency()
    return intelligenceRepository.listPeerGroups()
  }

  async benchmarkIndicators(): Promise<BenchmarkIndicatorSpec[]> {
    await latency()
    return intelligenceRepository.benchmarkIndicators()
  }

  async periodLabels(): Promise<string[]> {
    await latency()
    return periodLabels()
  }

  async benchmark(peerGroupIdOrRef: string, indicatorCodes: string[], period?: string): Promise<BenchmarkComparison | undefined> {
    await latency()
    return intelligenceRepository.benchmark(peerGroupIdOrRef, indicatorCodes, period ?? '')
  }

  // -- §13.4 AI supervisory assistant ---------------------------------------------

  async suggestedPrompts(): Promise<AiSuggestedPrompt[]> {
    await latency()
    return AI_SUGGESTED_PROMPTS.map((p) => ({ ...p }))
  }

  async listConversations(): Promise<AiConversation[]> {
    await latency()
    return intelligenceRepository.listConversations()
  }

  async getConversation(id: string): Promise<AiConversation | undefined> {
    await latency()
    return intelligenceRepository.getConversation(id)
  }

  async ask(input: AiAskInput, actor: ActorContext): Promise<AiConversation> {
    // Scripted demo assistant — regulator roles with use-ai-assistant only;
    // institution roles are refused (§13.2 permission-aware rule, §19).
    assertRegulator(actor, 'use-ai-assistant')
    await latency()
    return intelligenceRepository.ask(input.conversationId, input.capability, input.prompt, input.context, actor)
  }
}

export const intelligenceService: IntelligenceService = USE_LIVE_API
  ? createApiIntelligenceService(new MockIntelligenceService())
  : new MockIntelligenceService()
