/**
 * Intelligence & reporting domain types (Spec §13.1–§13.4, Phase 5B).
 * Covers supervisory reports, industry intelligence (incl. the systemic-risk
 * watchlist, interconnectedness and macroprudential scenarios), peer
 * benchmarking and the AI supervisory assistant.
 *
 * HONESTY RULES (Spec §17.4/§17.5) baked into the shapes:
 * - every AI assistant message carries the permanent `demoAiLabel`
 *   ("Demo AI response") — the prototype contains NO real AI;
 * - report generation/issuance terminates in the status 'Generated (demo)',
 *   mirroring the specialist report workflow ('Issued (demo)');
 * - all benchmarking/systemic/industry figures are illustrative demo data.
 */
import type { RiskRating } from '@/types/common'

// ---------------------------------------------------------------------------
// §13.1 Supervisory reports
// ---------------------------------------------------------------------------

/** The thirteen §13.1 report-catalogue types (codes are demo-stable). */
export type ReportTypeCode =
  | 'RPT-EXM' // Institution examination report
  | 'RPT-RSK' // Institutional risk assessment
  | 'RPT-PRU' // Prudential compliance
  | 'RPT-CAP' // Capital adequacy
  | 'RPT-ASQ' // Asset quality
  | 'RPT-LIQ' // Liquidity
  | 'RPT-GOV' // Governance
  | 'RPT-CYB' // Cybersecurity
  | 'RPT-AML' // AML/CFT
  | 'RPT-CPC' // Consumer protection
  | 'RPT-ENF' // Enforcement
  | 'RPT-IND' // Industry risk
  | 'RPT-PLN' // Supervisory plan execution

/** Report lifecycle. The terminal state is honestly labelled — nothing real
 *  is generated, issued or distributed in the prototype (§17.4). */
export type ReportStatus = 'Draft' | 'In Review' | 'Approved' | 'Returned' | 'Generated (demo)'

/** Catalogue entry describing one §13.1 report type. */
export interface ReportDefinition {
  code: ReportTypeCode
  name: string
  description: string
  /** Section keys offered by the builder ("choose approved sections"). */
  defaultSections: ReportSectionSpec[]
  /** Data-scope choices offered by the builder. */
  dataScopes: string[]
  /** Institution-scoped (true) or portfolio/industry-wide (false). */
  institutionScoped: boolean
}

export interface ReportSectionSpec {
  key: string
  label: string
  /** One-line description of what the section would contain. */
  summary: string
}

/** A cross-module source/evidence reference carried by reports and
 *  intelligence artefacts. `link` is a real prototype route (no dead ends);
 *  refs without a resolvable route stay labelled, never broken. */
export interface ReportSourceRef {
  id: string
  kind:
    | 'examination'
    | 'finding'
    | 'corrective-action'
    | 'directive'
    | 'enforcement'
    | 'sanction'
    | 'return-submission'
    | 'alert'
    | 'evidence'
    | 'framework'
    | 'obligation'
    | 'specialist-assessment'
    | 'thematic-cycle'
    | 'stress-run'
    | 'document'
  /** Human reference, e.g. FND-2026-101 or MBA/AML/2023 §6.3. */
  ref: string
  label: string
  /** In-app route when the target exists in the prototype. */
  link?: string
}

export interface ReportApprovalEvent {
  id: string
  at: string
  actorName: string
  actorRoleLabel: string
  action: 'Created' | 'Saved' | 'Routed for review' | 'Changes requested' | 'Approved' | 'Generated (demo)'
  comment?: string
}

export interface ReportComment {
  id: string
  at: string
  authorName: string
  text: string
}

export interface SupervisoryReport {
  /** UUID-shaped id */
  id: string
  /** Human reference, e.g. RPT-2026-014. */
  reference: string
  typeCode: ReportTypeCode
  typeName: string
  title: string
  /** Target institution (institution-scoped types) or undefined for
   *  portfolio/industry-wide reports. */
  institutionId?: string
  /** Portfolio or industry scope label (e.g. "All supervised institutions"). */
  portfolio?: string
  /** Reporting period label, e.g. "Q4 2026". */
  period: string
  status: ReportStatus
  version: string
  authorName: string
  reviewerName?: string
  /** Sections chosen in the builder (approved section list only). */
  sections: ReportSectionSpec[]
  /** Chosen data scope. */
  dataScope: string
  /** Evidence and source references (§13.1 report detail). */
  sourceRefs: ReportSourceRef[]
  approvalTrail: ReportApprovalEvent[]
  comments: ReportComment[]
  /** Set when the simulated export/generation ran (§17.4 honesty). */
  generatedAt?: string
  generatedByName?: string
  /** Honesty note rendered with Generated (demo) reports. */
  generationNote?: string
  createdAt: string
  updatedAt: string
}

export interface BuildReportInput {
  typeCode: ReportTypeCode
  title: string
  institutionId?: string
  portfolio?: string
  period: string
  sectionKeys: string[]
  dataScope: string
  /** Optional pre-linked story refs (builder suggests from the anchors). */
  sourceRefs?: Array<Omit<ReportSourceRef, 'id'>>
}

// ---------------------------------------------------------------------------
// §13.2 Industry intelligence
// ---------------------------------------------------------------------------

/** One point of an industry aggregate trend (derived from the SAME
 *  institution snapshots the rest of the prototype uses — no parallel data). */
export interface IndustryTrendPoint {
  periodEnd: string
  periodLabel: string
  /** Asset-weighted aggregate %, illustrative demo figures. */
  capitalAdequacyPct: number
  nplPct: number
  liquidityRatioPct: number
  roaPct: number
  /** Count of institutions included in the aggregate. */
  institutionCount: number
}

export interface IndustryRiskDistribution {
  rating: RiskRating
  count: number
  institutionNames: string[]
}

export interface IndustryOverview {
  /** Latest period the aggregates are computed for. */
  periodLabel: string
  institutionCount: number
  aggregateCarPct: number
  aggregateNplPct: number
  aggregateLcrPct: number
  aggregateRoaPct: number
  trend: IndustryTrendPoint[]
  riskDistribution: IndustryRiskDistribution[]
  /** Share of total demo assets held by the four largest institutions (%). */
  concentrationTop4Pct: number
}

export interface SectorCreditExposure {
  id: string
  sector: string
  /** Exposure in demo MRD millions. */
  exposureMM: string
  /** Share of the aggregate loan book (%). */
  sharePct: number
  nplPct: number
  trend: 'Rising' | 'Stable' | 'Falling'
  /** Story note tying the sector to the demo world where applicable. */
  note: string
  relatedRefs: string[]
}

export interface ThirdPartyExposure {
  id: string
  /** Fictional provider name (§17.5 — no real vendors). */
  provider: string
  service: string
  criticality: 'Critical' | 'High' | 'Medium'
  dependentInstitutionIds: string[]
  note: string
}

export interface InterbankExposure {
  id: string
  fromInstitutionId: string
  toInstitutionId: string
  /** Exposure in demo MRD millions. */
  amountMM: string
  kind: 'Interbank placement' | 'Syndicated participation' | 'Correspondent balance' | 'Repo'
  note?: string
}

export interface EmergingRiskTheme {
  id: string
  reference: string
  theme: string
  description: string
  severity: RiskRating
  firstObserved: string
  relatedRefs: string[]
  /** Links resolve to live prototype routes where the target exists. */
  sourceLinks: ReportSourceRef[]
}

/** Systemic-risk watchlist entry (§13.2 Systemic Risk tab). */
export interface SystemicRiskEntry {
  id: string
  reference: string
  title: string
  domain: 'Interconnectedness' | 'Institution distress' | 'Third-party concentration' | 'Funding stress' | 'Financial crime' | 'Market concentration'
  likelihood: 'Low' | 'Medium' | 'High'
  impact: 'Low' | 'Medium' | 'High' | 'Severe'
  severity: RiskRating
  status: 'Monitoring' | 'Escalated' | 'Mitigating' | 'Closed'
  description: string
  /** Early-warning indicators watched for this entry. */
  indicators: string[]
  mitigation: string
  relatedRefs: string[]
  sourceLinks: ReportSourceRef[]
  raisedDate: string
  lastReviewed: string
}

/** Macroprudential scenario (§13.2 tab; Journey E step 5). */
export interface MacroprudentialScenario {
  id: string
  reference: string
  name: string
  description: string
  severity: 'Baseline' | 'Adverse' | 'Severe'
  assumptions: string[]
  /** Illustrative simulated impacts — never official results (§17.4). */
  impacts: Array<{ metric: string; baseline: string; stressed: string; delta: string }>
  relatedRefs: string[]
  sourceLinks: ReportSourceRef[]
  status: 'Draft' | 'Run (demo)' | 'Approved (demo)'
  lastRunAt?: string
}

/** Q4 2026 thematic cycle — the shared §17.5 story-world anchor for
 *  intelligence/report content (AML & cyber resilience; fictional text). */
export interface ThematicCycle {
  id: string
  reference: string
  title: string
  period: string
  themes: string[]
  status: 'In fieldwork' | 'Reporting' | 'Closed'
  scopeText: string
  /** Honest labelling: thematic narrative text is fictional/anonymised. */
  fictionalNotice: string
  sourceLinks: ReportSourceRef[]
}

/** Intelligence report (§13.2 Intelligence Reports tab; Journey E step 6). */
export interface IntelligenceReport {
  id: string
  reference: string
  title: string
  theme: string
  period: string
  status: 'Draft' | 'Generated (demo)' | 'Published (demo)'
  summary: string
  highlights: string[]
  sourceLinks: ReportSourceRef[]
  generatedByName?: string
  generatedAt?: string
  /** Honesty note — generation is simulated in the prototype session. */
  generationNote?: string
  createdAt: string
}

export interface GenerateIntelligenceReportInput {
  title: string
  theme: string
  period: string
  /** Thematic cycle reference to anchor (e.g. THC-2026-Q4). */
  thematicCycleRef?: string
  summary: string
}

// ---------------------------------------------------------------------------
// §13.3 Peer benchmarking
// ---------------------------------------------------------------------------

export type PeerGroupBasis = 'Category' | 'Size' | 'Business model' | 'Jurisdiction' | 'Systemic importance'

export interface PeerGroup {
  id: string
  reference: string
  name: string
  basis: PeerGroupBasis
  description: string
  memberInstitutionIds: string[]
}

export interface BenchmarkIndicatorSpec {
  code: 'CAR' | 'NPL' | 'LCR' | 'ROA' | 'ROE' | 'ASSETS'
  label: string
  unit: '%' | 'MRD m'
  higherIsBetter: boolean
  description: string
}

export interface BenchmarkInstitutionValue {
  institutionId: string
  /** Display name — masked ("Institution A") when confidentiality
   *  suppression applies (small peer groups, §13.3). */
  displayName: string
  suppressed: boolean
  /** Indicator code -> value (numbers for charts; assets in MRD m). */
  values: Record<string, number>
}

export interface BenchmarkIndicatorStats {
  code: string
  count: number
  median: number
  q1: number
  q3: number
  min: number
  max: number
  /** True when the group is too small to publish distribution statistics
   *  without exposing identifiable data (§13.3 confidentiality). */
  suppressed: boolean
}

export interface BenchmarkComparison {
  peerGroupId: string
  peerGroupName: string
  periodLabel: string
  indicatorCodes: string[]
  institutions: BenchmarkInstitutionValue[]
  stats: BenchmarkIndicatorStats[]
  /** Period trend per indicator: periodLabel -> group median. */
  trend: Record<string, Array<{ periodLabel: string; median: number }>>
  confidentialityNote: string
}

// ---------------------------------------------------------------------------
// §13.4 AI supervisory assistant
// ---------------------------------------------------------------------------

/** The seven capabilities represented in the prototype (§13.4). */
export type AiCapability =
  | 'summarise-framework'
  | 'draft-examination-programme'
  | 'analyse-prudential-trends'
  | 'explain-alert'
  | 'draft-finding'
  | 'summarise-examination'
  | 'review-remediation-evidence'

export interface AiSuggestedPrompt {
  id: string
  capability: AiCapability
  label: string
  prompt: string
  /** Demo context the canned response is scripted against. */
  contextHint: string
}

/** Simulated retrieval reference (§13.4 "retrieved references" — the
 *  prototype performs NO real retrieval; refs point at real demo records). */
export interface AiSourceRef {
  id: string
  ref: string
  kind: string
  label: string
  link?: string
  /** Honest note that the retrieval is simulated. */
  note: string
}

export interface AiMessage {
  id: string
  role: 'user' | 'assistant'
  content: string
  at: string
  userName?: string
  /** PERMANENT honesty label on every assistant message (§17.4). */
  demoAiLabel?: 'Demo AI response'
  /** Disclaimer rendered under every assistant message. */
  disclaimer?: string
  sources?: AiSourceRef[]
  /** Draft-analysis panel content (§13.4), when the capability produces one. */
  draftAnalysis?: string
  capability?: AiCapability
}

export interface AiConversation {
  id: string
  title: string
  createdAt: string
  userName: string
  /** Linked institution/examination for the history page (§13.4). */
  institutionId?: string
  examinationRef?: string
  subject: string
  messages: AiMessage[]
  /** True for conversations created in the current prototype session. */
  sessionCreated?: boolean
}

export interface AiContextSelection {
  institutionId?: string
  /** Period label, e.g. "Q3 2026". */
  period?: string
  /** Free-form record refs the simulated retrieval anchors to
   *  (e.g. EWA-2026-011, EXM-2026-014, MBA/AML/2023). */
  recordRef?: string
}

export interface AiAskInput {
  conversationId?: string
  capability: AiCapability
  prompt: string
  context: AiContextSelection
}
