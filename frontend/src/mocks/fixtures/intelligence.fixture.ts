/**
 * Intelligence & reporting fixtures (Spec §13, Phase 5B). Extends the ONE
 * story-world (Spec §17.5) — no parallel dataset:
 *   Q4 2026 thematic cycle THC-2026-Q4 (AML transaction monitoring & cyber
 *   resilience) anchors the industry-risk report RPT-2026-009, the thematic
 *   intelligence brief IR-2026-005, emerging theme ERT-2026-01/02 and
 *   systemic entries SR-2026-002/004.
 *   Meridian   EXM-2026-014 → FND-2026-101/107 → CAP-2026-003 →
 *              DIR-2026-004 → ENF-2026-001 (SAN-2026-002 proposal) feeds the
 *              in-review examination report RPT-2026-014.
 *   Vanguard   restructuring (ENF-2026-002, SAN-2026-001, SUB-2026-0143,
 *              EWA-2026-008) feeds RPT-2026-011, systemic entry SR-2026-001
 *              and macroprudential scenario MPS-2026-001.
 *   Northstar  SUB-2026-0144 → EWA-2026-011 → DIR-2026-002 → EXM-2026-024
 *              feeds RPT-2026-002 (Generated (demo)) and SR-2026-003.
 * Industry aggregates and benchmarking statistics are DERIVED in the
 * repository from the existing institution snapshots — only genuinely new
 * narrative content (sectors, providers, interbank links, systemic entries,
 * scenarios, AI scripts) is seeded here. All of it is fictional/anonymised
 * demo content (§17.5); nothing real is analysed, generated or distributed.
 */
import { demoUuid, iso, isoDateTime } from '@/mocks/fixtures/demoIds'
import { INST_IDS, INSTITUTIONS } from '@/mocks/fixtures/institutions.fixture'
import { DIRECTIVES, SANCTIONS } from '@/mocks/fixtures/enforcement.fixture'
import { SPECIALIST_ASSESSMENTS, SPECIALIST_DOMAINS } from '@/mocks/fixtures/specialist.fixture'
import {
  CORRECTIVE_ACTIONS,
  EARLY_WARNING_ALERTS,
  ENFORCEMENT_CASES,
  EXAMINATIONS,
  FINDINGS,
  RETURN_SUBMISSIONS,
} from '@/mocks/fixtures/supervision.fixture'
import type {
  AiCapability,
  EmergingRiskTheme,
  IntelligenceReport,
  InterbankExposure,
  MacroprudentialScenario,
  PeerGroup,
  ReportDefinition,
  ReportSectionSpec,
  ReportSourceRef,
  SectorCreditExposure,
  SupervisoryReport,
  SystemicRiskEntry,
  ThematicCycle,
  ThirdPartyExposure,
  AiConversation,
  AiSuggestedPrompt,
} from '@/types/intelligence'

// ---------------------------------------------------------------------------
// Story-link resolution (live routes only — no dead ends, no broken links)
// ---------------------------------------------------------------------------

const examLink = (ref: string): string | undefined => {
  const e = EXAMINATIONS.find((x) => x.reference === ref)
  return e ? `/app/examinations/${e.id}` : undefined
}
const findingLink = (ref: string): string | undefined => {
  const f = FINDINGS.find((x) => x.reference === ref)
  return f ? `/app/findings/${f.id}` : undefined
}
const capLink = (ref: string): string | undefined =>
  CORRECTIVE_ACTIONS.some((c) => c.reference === ref)
    ? `/app/corrective-action-plans?cap=${encodeURIComponent(ref)}`
    : undefined
const directiveLink = (ref: string): string | undefined =>
  DIRECTIVES.some((d) => d.reference === ref)
    ? `/app/directives?reference=${encodeURIComponent(ref)}`
    : undefined
const enforcementLink = (ref: string): string | undefined => {
  const c = ENFORCEMENT_CASES.find((x) => x.reference === ref)
  return c ? `/app/enforcement/${c.id}` : undefined
}
const sanctionLink = (ref: string): string | undefined =>
  SANCTIONS.some((s) => s.reference === ref)
    ? `/app/sanctions?reference=${encodeURIComponent(ref)}`
    : undefined
const submissionLink = (ref: string): string | undefined => {
  const s = RETURN_SUBMISSIONS.find((x) => x.reference === ref)
  return s ? `/app/returns/${s.id}` : undefined
}
const alertLink = (ref: string): string | undefined =>
  EARLY_WARNING_ALERTS.some((a) => a.reference === ref)
    ? `/app/early-warnings?reference=${encodeURIComponent(ref)}`
    : undefined
const specialistLink = (ref: string): string | undefined => {
  const a = SPECIALIST_ASSESSMENTS.find((x) => x.reference === ref)
  if (!a) return undefined
  const route = SPECIALIST_DOMAINS[a.domain]?.route ?? '/app/specialist'
  return `${route}?assessment=${encodeURIComponent(ref)}`
}
const frameworkLink = (citation: string): string | undefined => {
  const code = citation.split(' §')[0]
  return `/app/regulatory/frameworks?framework=${encodeURIComponent(code)}`
}

/** Resolve a live prototype route for a story reference (used by the
 *  repository for AI simulated-retrieval sources too). */
export function resolveStoryLink(kind: ReportSourceRef['kind'], ref: string): string | undefined {
  switch (kind) {
    case 'examination': return examLink(ref)
    case 'finding': return findingLink(ref)
    case 'corrective-action': return capLink(ref)
    case 'directive': return directiveLink(ref)
    case 'enforcement': return enforcementLink(ref)
    case 'sanction': return sanctionLink(ref)
    case 'return-submission': return submissionLink(ref)
    case 'alert': return alertLink(ref)
    case 'evidence': return `/app/evidence?search=${encodeURIComponent(ref)}`
    case 'framework': return frameworkLink(ref)
    case 'specialist-assessment': return specialistLink(ref)
    case 'thematic-cycle': return `/app/intelligence?tab=overview&cycle=${encodeURIComponent(ref)}`
    case 'stress-run': return `/app/prudential/stress-testing?run=${encodeURIComponent(ref)}`
    default: return undefined
  }
}

let subN = 0
const subId = (): string => demoUuid(121, ++subN)

/** Build a source ref with its live link resolved where one exists. */
const src = (
  kind: ReportSourceRef['kind'],
  ref: string,
  label: string,
): ReportSourceRef => ({ id: subId(), kind, ref, label, link: resolveStoryLink(kind, ref) })

// ---------------------------------------------------------------------------
// §13.1 Report catalogue (thirteen types)
// ---------------------------------------------------------------------------

const sec = (key: string, label: string, summary: string): ReportSectionSpec => ({ key, label, summary })

const BASE_SECTIONS: ReportSectionSpec[] = [
  sec('exec', 'Executive summary', 'One-page summary of purpose, key conclusions and recommended supervisory response.'),
  sec('scope', 'Background & scope', 'Mandate, coverage period, entities and activities in scope.'),
  sec('method', 'Methodology & data sources', 'Procedures applied, returns and evidence relied upon, limitations.'),
  sec('analysis', 'Analysis', 'Detailed analysis against the applicable fictional MBA requirements.'),
  sec('conclusions', 'Conclusions & rating', 'Conclusions with the illustrative demo rating/contribution.'),
  sec('recommendations', 'Recommendations', 'Recommended supervisory actions, owners and deadlines.'),
  sec('annexes', 'Annexes', 'Data tables, sample selections and cross-reference lists.'),
]

const withExtra = (extra: ReportSectionSpec[]): ReportSectionSpec[] => [
  ...BASE_SECTIONS.slice(0, 4),
  ...extra,
  ...BASE_SECTIONS.slice(4),
]

export const REPORT_DEFINITIONS: ReportDefinition[] = [
  {
    code: 'RPT-EXM',
    name: 'Institution examination report',
    description: 'Full report of an on-site examination: findings, ratings, management response and follow-up plan.',
    defaultSections: withExtra([
      sec('findings', 'Findings & risk ratings', 'Each finding with the five Cs, risk rating and corrective action link.'),
      sec('mgmt-response', 'Management response', 'Institution responses and agreed commitments.'),
    ]),
    dataScopes: ['Full institution', 'Risk-focused sample', 'Thematic slice'],
    institutionScoped: true,
  },
  {
    code: 'RPT-RSK',
    name: 'Institutional risk assessment',
    description: 'Risk assessment outcome report: inherent risk, control effectiveness and residual risk by dimension.',
    defaultSections: withExtra([sec('dimensions', 'Dimension scores', 'CAMELS-style dimension scores with drivers and trend.')]),
    dataScopes: ['Full institution', 'Portfolio-wide'],
    institutionScoped: true,
  },
  {
    code: 'RPT-PRU',
    name: 'Prudential compliance',
    description: 'Compliance with prudential limits and return obligations over the reporting period.',
    defaultSections: withExtra([sec('limits', 'Limit compliance', 'Breaches and near-misses against the demo prudential limits.')]),
    dataScopes: ['Full institution', 'Indicator subset'],
    institutionScoped: true,
  },
  {
    code: 'RPT-CAP',
    name: 'Capital adequacy',
    description: 'Capital position, composition, buffers and restoration planning.',
    defaultSections: withExtra([sec('capital', 'Capital composition & buffers', 'CET1/Tier 1/Tier 2 composition against the demo minimum.')]),
    dataScopes: ['Full institution', 'Group consolidated'],
    institutionScoped: true,
  },
  {
    code: 'RPT-ASQ',
    name: 'Asset quality',
    description: 'Loan-book classification, provisioning adequacy, concentrations and large exposures.',
    defaultSections: withExtra([sec('concentrations', 'Concentrations & large exposures', 'Sector and borrower concentrations against demo limits.')]),
    dataScopes: ['Full institution', 'Sample-based'],
    institutionScoped: true,
  },
  {
    code: 'RPT-LIQ',
    name: 'Liquidity',
    description: 'Liquidity coverage, funding profile, ALM and contingency readiness.',
    defaultSections: withExtra([sec('funding', 'Funding profile', 'Funding mix, wholesale concentration and LCR/NSFR trend.')]),
    dataScopes: ['Full institution', 'Indicator subset'],
    institutionScoped: true,
  },
  {
    code: 'RPT-GOV',
    name: 'Governance',
    description: 'Board effectiveness, governance framework and conduct outcomes.',
    defaultSections: BASE_SECTIONS,
    dataScopes: ['Full institution', 'Board & committees'],
    institutionScoped: true,
  },
  {
    code: 'RPT-CYB',
    name: 'Cybersecurity',
    description: 'Cyber resilience posture, incident history and third-party dependency review.',
    defaultSections: withExtra([sec('third-party', 'Third-party dependency', 'Critical provider concentration and assurance coverage.')]),
    dataScopes: ['Full institution', 'Thematic slice'],
    institutionScoped: true,
  },
  {
    code: 'RPT-AML',
    name: 'AML/CFT',
    description: 'AML/CFT programme effectiveness: governance, CDD, transaction monitoring and STR quality.',
    defaultSections: withExtra([sec('monitoring', 'Transaction monitoring effectiveness', 'Rule coverage, tuning governance and back-test outcomes (fictional/anonymised samples).')]),
    dataScopes: ['Full institution', 'Risk-focused sample', 'Thematic slice'],
    institutionScoped: true,
  },
  {
    code: 'RPT-CPC',
    name: 'Consumer protection',
    description: 'Market conduct, complaints handling and fair-treatment outcomes.',
    defaultSections: BASE_SECTIONS,
    dataScopes: ['Full institution', 'Complaints sample'],
    institutionScoped: true,
  },
  {
    code: 'RPT-ENF',
    name: 'Enforcement',
    description: 'Enforcement activity report: cases, directives, sanctions and closure outcomes.',
    defaultSections: withExtra([sec('cases', 'Case inventory', 'Open and closed cases with measures and approval trail.')]),
    dataScopes: ['Portfolio-wide', 'Single case'],
    institutionScoped: false,
  },
  {
    code: 'RPT-IND',
    name: 'Industry risk',
    description: 'Industry-wide risk report: aggregates, emerging themes, systemic watchlist and thematic-cycle outcomes.',
    defaultSections: withExtra([
      sec('themes', 'Emerging risk themes', 'Cross-institution themes with evidence anchors.'),
      sec('systemic', 'Systemic risk watchlist', 'Watchlist entries, scenarios and mitigation posture.'),
    ]),
    dataScopes: ['Portfolio-wide', 'Peer group', 'Thematic slice'],
    institutionScoped: false,
  },
  {
    code: 'RPT-PLN',
    name: 'Supervisory plan execution',
    description: 'Execution of the supervisory plan: coverage, completions, slippage and resource utilisation.',
    defaultSections: BASE_SECTIONS,
    dataScopes: ['Portfolio-wide', 'Team-level'],
    institutionScoped: false,
  },
]

export const REPORT_DEFINITION_BY_CODE: Record<string, ReportDefinition> = Object.fromEntries(
  REPORT_DEFINITIONS.map((d) => [d.code, d]),
)

// ---------------------------------------------------------------------------
// Q4 2026 thematic cycle (shared anchor for intelligence/report content)
// ---------------------------------------------------------------------------

export const THEMATIC_CYCLE: ThematicCycle = {
  id: demoUuid(132, 1),
  reference: 'THC-2026-Q4',
  title: 'Q4 2026 Thematic Review Cycle — AML transaction monitoring & cyber resilience',
  period: 'Q4 2026',
  themes: ['AML/CFT transaction monitoring', 'Cyber resilience & third-party risk'],
  status: 'In fieldwork',
  scopeText:
    'The Q4 2026 thematic cycle reviews (a) transaction-monitoring rule coverage and tuning governance at Meridian Commercial Bank, following the structured-deposit typology gaps identified under EXM-2026-014 (FND-2026-101/107, remediated via CAP-2026-003 and directive DIR-2026-004), and (b) cyber resilience and critical third-party dependency at Crestline Payment Bank (EXM-2026-005, FND-2026-062/066, CAP-2026-008), extended to the payment-bank cohort that shares the fictional PaySwitch Nexus agent-network platform. Outcomes feed the industry risk report RPT-2026-009 and the thematic intelligence brief IR-2026-005.',
  fictionalNotice:
    'All thematic narrative content is fictional and anonymised demo text (Spec §17.5). Typologies, incidents and institutions described do not exist; nothing here is real supervisory analysis.',
  sourceLinks: [
    src('examination', 'EXM-2026-014', 'Meridian AML/CFT targeted examination'),
    src('examination', 'EXM-2026-005', 'Crestline cyber resilience review'),
    src('finding', 'FND-2026-101', 'AML transaction monitoring gaps'),
    src('finding', 'FND-2026-066', 'Cyber incident-response gaps'),
    src('corrective-action', 'CAP-2026-003', 'Meridian AML remediation plan'),
    src('corrective-action', 'CAP-2026-008', 'Crestline cyber remediation plan'),
    src('directive', 'DIR-2026-004', 'Meridian AML corrective directive'),
    src('specialist-assessment', 'AMLA-2026-001', 'Meridian AML/CFT programme assessment'),
    src('specialist-assessment', 'CYBA-2026-001', 'Crestline cyber assessment'),
    src('specialist-assessment', 'AMLA-2026-002', 'Crestline Q4 thematic AML review'),
  ],
}

// ---------------------------------------------------------------------------
// §13.1 Supervisory report seeds (story-anchored)
// ---------------------------------------------------------------------------

const report = (
  n: number,
  reference: string,
  typeCode: ReportDefinition['code'],
  title: string,
  partial: Omit<Partial<SupervisoryReport>, 'approvalTrail'> & {
    period: string
    status: SupervisoryReport['status']
    authorName: string
    version: string
    dataScope: string
    sectionKeys: string[]
    sourceRefs: ReportSourceRef[]
    approvalTrail: Array<Omit<SupervisoryReport['approvalTrail'][number], 'id'>>
  },
): SupervisoryReport => {
  const def = REPORT_DEFINITION_BY_CODE[typeCode]
  return {
    id: demoUuid(120, n),
    reference,
    typeCode,
    typeName: def.name,
    title,
    sections: def.defaultSections.filter((s) => partial.sectionKeys.includes(s.key)),
    comments: [],
    createdAt: iso(2026, 10, 5),
    updatedAt: iso(2026, 11, 10),
    ...partial,
    approvalTrail: partial.approvalTrail.map((e) => ({ ...e, id: subId() })),
  } as SupervisoryReport
}

export const SUPERVISORY_REPORTS: SupervisoryReport[] = [
  report(1, 'RPT-2026-014', 'RPT-EXM', 'EXM-2026-014 — Meridian AML/CFT targeted examination report', {
    institutionId: INST_IDS.meridian,
    period: 'Q4 2026',
    status: 'In Review',
    version: 'v0.4',
    authorName: 'Chuka Eze',
    reviewerName: 'Hauwa Sadiq',
    dataScope: 'Risk-focused sample',
    sectionKeys: ['exec', 'scope', 'method', 'analysis', 'findings', 'mgmt-response', 'conclusions', 'recommendations', 'annexes'],
    sourceRefs: [
      src('examination', 'EXM-2026-014', 'AML/CFT targeted examination'),
      src('finding', 'FND-2026-101', 'Transaction monitoring gaps (High)'),
      src('finding', 'FND-2026-107', 'CDD refresh backlog'),
      src('corrective-action', 'CAP-2026-003', 'Remediation plan'),
      src('directive', 'DIR-2026-004', 'Corrective directive'),
      src('enforcement', 'ENF-2026-001', 'Enforcement case'),
      src('evidence', 'EV-2026-110', 'Monitoring-rule back-test sample'),
      src('framework', 'MBA/AML/2023 §6.3', 'Transaction monitoring requirement'),
      src('thematic-cycle', 'THC-2026-Q4', 'Q4 2026 thematic cycle'),
    ],
    approvalTrail: [
      { at: isoDateTime(-40, 9, 0), actorName: 'Chuka Eze', actorRoleLabel: 'Examination Team Lead', action: 'Created', comment: 'Draft opened from the EXM-2026-014 fieldwork results (demo).' },
      { at: isoDateTime(-20, 14, 30), actorName: 'Chuka Eze', actorRoleLabel: 'Examination Team Lead', action: 'Saved', comment: 'Findings and management response sections completed (demo draft).' },
      { at: isoDateTime(-8, 10, 0), actorName: 'Chuka Eze', actorRoleLabel: 'Examination Team Lead', action: 'Routed for review', comment: 'Routed to the reviewer ahead of the enforcement cross-reference check (demo).' },
    ],
    comments: [
      { id: subId(), at: isoDateTime(-5, 11, 30), authorName: 'Hauwa Sadiq', text: 'Please cross-check the enforcement timeline against ENF-2026-001 and confirm the SAN-2026-002 proposal is labelled as a proposal only (demo review comment).' },
    ],
    createdAt: iso(2026, 10, 12),
    updatedAt: iso(2026, 11, 16),
  }),
  report(2, 'RPT-2026-011', 'RPT-CAP', 'Vanguard Regional Bank — capital adequacy & restructuring report', {
    institutionId: INST_IDS.vanguard,
    period: 'Q4 2026',
    status: 'Approved',
    version: 'v1.0',
    authorName: 'Fatima Bello',
    reviewerName: 'Tunde Bakare',
    dataScope: 'Full institution',
    sectionKeys: ['exec', 'scope', 'method', 'analysis', 'capital', 'conclusions', 'recommendations', 'annexes'],
    sourceRefs: [
      src('return-submission', 'SUB-2026-0143', 'Rejected MPR-09 capital return (CAR 6.4%)'),
      src('alert', 'EWA-2026-008', 'Sustained CAR breach alert'),
      src('enforcement', 'ENF-2026-002', 'Restructuring enforcement case'),
      src('sanction', 'SAN-2026-001', 'Licence suspension (imposed, demo)'),
      src('corrective-action', 'CAP-2026-007', 'Capital restoration plan'),
      src('finding', 'FND-2026-033', 'Related-party lending breaches'),
    ],
    approvalTrail: [
      { at: isoDateTime(-30, 9, 30), actorName: 'Fatima Bello', actorRoleLabel: 'Prudential Analyst', action: 'Created', comment: 'Opened from the rejected SUB-2026-0143 and EWA-2026-008 escalation (demo).' },
      { at: isoDateTime(-14, 10, 0), actorName: 'Fatima Bello', actorRoleLabel: 'Prudential Analyst', action: 'Routed for review', comment: 'Restoration-path analysis complete (demo).' },
      { at: isoDateTime(-6, 15, 0), actorName: 'Tunde Bakare', actorRoleLabel: 'Deputy Director, Banking Supervision', action: 'Approved', comment: 'Approved for generation; figures reconcile with the enforcement file (demo approval).' },
    ],
    createdAt: iso(2026, 10, 20),
    updatedAt: iso(2026, 11, 14),
  }),
  report(3, 'RPT-2026-002', 'RPT-PRU', 'Northstar Merchant Bank — prudential compliance report (liquidity watch)', {
    institutionId: INST_IDS.northstar,
    period: 'Q3 2026',
    status: 'Generated (demo)',
    version: 'v1.1',
    authorName: 'Fatima Bello',
    reviewerName: 'Tunde Bakare',
    dataScope: 'Indicator subset',
    sectionKeys: ['exec', 'scope', 'method', 'analysis', 'limits', 'conclusions', 'recommendations'],
    sourceRefs: [
      src('return-submission', 'SUB-2026-0144', 'MPR-04 October 2026 (LCR 104.2%)'),
      src('alert', 'EWA-2026-011', 'LCR amber early warning'),
      src('directive', 'DIR-2026-002', 'Liquidity buffer restoration directive'),
      src('examination', 'EXM-2026-024', 'Targeted liquidity examination'),
    ],
    approvalTrail: [
      { at: isoDateTime(-45, 9, 0), actorName: 'Fatima Bello', actorRoleLabel: 'Prudential Analyst', action: 'Created', comment: 'Prudential compliance review opened during the liquidity watch (demo).' },
      { at: isoDateTime(-30, 11, 0), actorName: 'Tunde Bakare', actorRoleLabel: 'Deputy Director, Banking Supervision', action: 'Approved', comment: 'Approved (demo).' },
      { at: isoDateTime(-28, 16, 30), actorName: 'Tunde Bakare', actorRoleLabel: 'Deputy Director, Banking Supervision', action: 'Generated (demo)', comment: 'Simulated export run in the prototype session — no real document was produced or distributed.' },
    ],
    generatedAt: isoDateTime(-28, 16, 30),
    generatedByName: 'Tunde Bakare',
    generationNote:
      'Generated (demo): the export/print run is a prototype SIMULATION (§17.4). No real report file was produced, distributed or stored beyond this browser session.',
    createdAt: iso(2026, 10, 1),
    updatedAt: iso(2026, 10, 24),
  }),
  report(4, 'RPT-2026-009', 'RPT-IND', 'Q4 2026 thematic cycle — industry risk report (AML & cyber resilience)', {
    portfolio: 'All supervised institutions (thematic cohort)',
    period: 'Q4 2026',
    status: 'Draft',
    version: 'v0.2',
    authorName: 'Daniel Adeyemi',
    dataScope: 'Thematic slice',
    sectionKeys: ['exec', 'scope', 'method', 'analysis', 'themes', 'systemic', 'conclusions', 'recommendations'],
    sourceRefs: [
      src('thematic-cycle', 'THC-2026-Q4', 'Q4 2026 thematic review cycle'),
      src('examination', 'EXM-2026-014', 'Meridian AML targeted examination'),
      src('examination', 'EXM-2026-005', 'Crestline cyber resilience review'),
      src('specialist-assessment', 'AMLA-2026-001', 'Meridian AML programme assessment'),
      src('specialist-assessment', 'AMLA-2026-002', 'Crestline Q4 thematic AML review'),
      src('specialist-assessment', 'CYBA-2026-001', 'Crestline cyber assessment'),
      src('finding', 'FND-2026-062', 'Agent-network control gaps'),
      src('finding', 'FND-2026-066', 'Cyber incident-response gaps'),
      src('finding', 'FND-2026-101', 'AML transaction monitoring gaps'),
    ],
    approvalTrail: [
      { at: isoDateTime(-18, 10, 0), actorName: 'Daniel Adeyemi', actorRoleLabel: 'Principal Examiner', action: 'Created', comment: 'Industry risk report opened for the Q4 2026 thematic cycle (demo).' },
      { at: isoDateTime(-4, 9, 30), actorName: 'Daniel Adeyemi', actorRoleLabel: 'Principal Examiner', action: 'Saved', comment: 'Emerging-theme and systemic-watchlist sections drafted from the thematic anchors (demo).' },
    ],
    createdAt: iso(2026, 11, 3),
    updatedAt: iso(2026, 11, 17),
  }),
  report(5, 'RPT-2025-031', 'RPT-AML', 'Meridian Commercial Bank — 2025 AML/CFT full examination report', {
    institutionId: INST_IDS.meridian,
    period: 'FY 2025',
    status: 'Generated (demo)',
    version: 'v1.2',
    authorName: 'Hauwa Sadiq',
    reviewerName: 'Amara Osei',
    dataScope: 'Full institution',
    sectionKeys: ['exec', 'scope', 'method', 'analysis', 'monitoring', 'conclusions', 'recommendations', 'annexes'],
    sourceRefs: [
      src('examination', 'EXM-2025-031', '2025 AML/CFT full examination'),
      src('finding', 'FND-2026-101', 'First identification of the monitoring gaps'),
      src('specialist-assessment', 'AMLA-2025-003', '2025 AML full assessment (Needs Improvement)'),
      src('framework', 'MBA/AML/2023 §4.1', 'Customer due diligence requirement'),
    ],
    approvalTrail: [
      { at: isoDateTime(-320, 9, 0), actorName: 'Hauwa Sadiq', actorRoleLabel: 'Examination Team Lead', action: 'Created', comment: '2025 full examination report (demo history).' },
      { at: isoDateTime(-300, 13, 0), actorName: 'Amara Osei', actorRoleLabel: 'Director of Supervision', action: 'Approved', comment: 'Approved (demo).' },
      { at: isoDateTime(-295, 10, 0), actorName: 'Amara Osei', actorRoleLabel: 'Director of Supervision', action: 'Generated (demo)', comment: 'Simulated export in the prototype session — historical demo record.' },
    ],
    generatedAt: isoDateTime(-295, 10, 0),
    generatedByName: 'Amara Osei',
    generationNote:
      'Generated (demo): simulated export for a historical demo report (§17.4). No real document exists or was distributed.',
    createdAt: iso(2025, 12, 10),
    updatedAt: iso(2026, 1, 8),
  }),
]

export const REPORT_ID_BY_REF: Record<string, string> = Object.fromEntries(
  SUPERVISORY_REPORTS.map((r) => [r.reference, r.id]),
)

// ---------------------------------------------------------------------------
// §13.2 Emerging risk themes
// ---------------------------------------------------------------------------

export const EMERGING_THEMES: EmergingRiskTheme[] = [
  {
    id: demoUuid(122, 1),
    reference: 'ERT-2026-01',
    theme: 'Structured-deposit money-laundering typology spreading across commercial banks',
    description:
      'The demo transaction-monitoring back-test under EXM-2026-014 identified a structured-deposit typology (cash placements just below the demo reporting threshold across multiple branches) that other commercial banks in the portfolio may not yet detect. Fictional/anonymised sample cases only.',
    severity: 'High',
    firstObserved: iso(2026, 9, 20),
    relatedRefs: ['FND-2026-101', 'DIR-2026-004', 'CAP-2026-003', 'THC-2026-Q4'],
    sourceLinks: [
      src('finding', 'FND-2026-101', 'Meridian monitoring gaps'),
      src('directive', 'DIR-2026-004', 'Corrective directive'),
      src('thematic-cycle', 'THC-2026-Q4', 'Q4 2026 thematic cycle'),
    ],
  },
  {
    id: demoUuid(122, 2),
    reference: 'ERT-2026-02',
    theme: 'Critical third-party concentration in core banking and agent-network platforms',
    description:
      'Four demo institutions run core banking on the fictional CoreBank Systems Ltd platform and three depend on the fictional PaySwitch Nexus agent network. A single provider outage would simultaneously impair payments and reporting at multiple institutions (see SR-2026-002 and scenario MPS-2026-002).',
    severity: 'High',
    firstObserved: iso(2026, 8, 5),
    relatedRefs: ['FND-2026-062', 'FND-2026-066', 'CAP-2026-008', 'SR-2026-002'],
    sourceLinks: [
      src('finding', 'FND-2026-062', 'Crestline agent-network control gaps'),
      src('finding', 'FND-2026-066', 'Cyber incident-response gaps'),
      src('corrective-action', 'CAP-2026-008', 'Crestline cyber remediation plan'),
    ],
  },
  {
    id: demoUuid(122, 3),
    reference: 'ERT-2026-03',
    theme: 'Wholesale funding tightening for merchant banks',
    description:
      'Demo MPR-04 returns show merchant-bank reliance on short-term wholesale funding while LCR readings drift toward the watch level (Northstar 104.2%, EWA-2026-011, DIR-2026-002). Rising demo policy rates would amplify refinancing stress across the cohort.',
    severity: 'Medium',
    firstObserved: iso(2026, 10, 2),
    relatedRefs: ['SUB-2026-0144', 'EWA-2026-011', 'DIR-2026-002', 'SR-2026-003'],
    sourceLinks: [
      src('return-submission', 'SUB-2026-0144', 'Northstar MPR-04 October 2026'),
      src('alert', 'EWA-2026-011', 'LCR amber early warning'),
      src('directive', 'DIR-2026-002', 'Liquidity buffer directive'),
    ],
  },
  {
    id: demoUuid(122, 4),
    reference: 'ERT-2026-04',
    theme: 'Regional-bank credit deterioration and insider-lending concentrations',
    description:
      'The Vanguard restructuring (NPL 21.7% demo figure, related-party breaches FND-2026-031/033) illustrates how quickly connected-party concentrations can erode capital at a regional bank. Portfolio-level sector concentration in construction is monitored under SR-2026-001.',
    severity: 'High',
    firstObserved: iso(2026, 9, 8),
    relatedRefs: ['ENF-2026-002', 'FND-2026-033', 'SAN-2026-001', 'SUB-2026-0143'],
    sourceLinks: [
      src('enforcement', 'ENF-2026-002', 'Vanguard restructuring case'),
      src('finding', 'FND-2026-033', 'Related-party lending breaches'),
      src('sanction', 'SAN-2026-001', 'Licence suspension (demo)'),
    ],
  },
]

// ---------------------------------------------------------------------------
// §13.2 Sector credit concentration (fictional demo figures)
// ---------------------------------------------------------------------------

const sector = (
  n: number,
  name: string,
  exposureMM: string,
  sharePct: number,
  nplPct: number,
  trend: SectorCreditExposure['trend'],
  note: string,
  relatedRefs: string[] = [],
): SectorCreditExposure => ({ id: demoUuid(123, n), sector: name, exposureMM, sharePct, nplPct, trend, note, relatedRefs })

export const SECTOR_EXPOSURES: SectorCreditExposure[] = [
  sector(1, 'Oil & Gas', '2140.5', 18.2, 4.1, 'Stable', 'Largest demo sector; syndicated participations concentrate at Meridian and Northstar.', ['EXM-2026-014']),
  sector(2, 'Construction & Real Estate', '1875.0', 16.0, 9.8, 'Rising', 'Connected-party construction facilities identified in the Vanguard restructuring drive the demo NPL figure.', ['ENF-2026-002', 'FND-2026-033']),
  sector(3, 'Trade & Commerce', '1520.8', 12.9, 3.6, 'Stable', 'Northstar trade-finance book monitored for concentration (demo).', ['EWA-2026-011']),
  sector(4, 'Agriculture', '980.2', 8.3, 6.2, 'Rising', 'Seasonal demo exposures at Delta Microfinance and Aurora.', ['FND-2026-051']),
  sector(5, 'Manufacturing', '1105.6', 9.4, 3.9, 'Stable', 'Demo portfolio steady; no institutions above the sector limit.', []),
  sector(6, 'Consumer & Retail', '1640.3', 13.9, 5.4, 'Rising', 'Structured-deposit typology observations sit alongside growing retail credit (fictional/anonymised).', ['FND-2026-101', 'THC-2026-Q4']),
  sector(7, 'Financial Institutions', '1290.4', 11.0, 2.2, 'Stable', 'Interbank placements — see the interconnectedness view.', ['SR-2026-001']),
  sector(8, 'Government & Public Sector', '1200.0', 10.2, 0.8, 'Falling', 'Demo sovereign exposure treated as low-risk in the illustrative figures.', []),
]

// ---------------------------------------------------------------------------
// §13.2 Common third-party/provider exposures (fictional providers, §17.5)
// ---------------------------------------------------------------------------

const provider = (
  n: number,
  name: string,
  service: string,
  criticality: ThirdPartyExposure['criticality'],
  dependentInstitutionIds: string[],
  note: string,
): ThirdPartyExposure => ({ id: demoUuid(124, n), provider: name, service, criticality, dependentInstitutionIds, note })

export const THIRD_PARTY_EXPOSURES: ThirdPartyExposure[] = [
  provider(1, 'CoreBank Systems Ltd (fictional)', 'Core banking platform', 'Critical', [INST_IDS.meridian, INST_IDS.delta, INST_IDS.aurora, INST_IDS.vanguard], 'Single-vendor core for four demo institutions; the 2025 Meridian core migration preceded the monitoring-rule tuning gaps (FND-2026-101).'),
  provider(2, 'PaySwitch Nexus Ltd (fictional)', 'Agent-network & switch platform', 'Critical', [INST_IDS.crestline, INST_IDS.delta, INST_IDS.unity], 'Shared agent-network platform behind the Crestline control gaps (FND-2026-062) and the Q4 2026 cyber thematic.'),
  provider(3, 'Meridia CloudHost Ltd (fictional)', 'Managed hosting & cloud', 'High', [INST_IDS.northstar, INST_IDS.crestline, INST_IDS.sentinel], 'Concentrated hosting footprint; assurance coverage reviewed under CAP-2026-008.'),
  provider(4, 'SecureVault HSM Ltd (fictional)', 'HSM & key management', 'High', [INST_IDS.meridian, INST_IDS.northstar, INST_IDS.crestline], 'Payment-key custody dependency for the PSB and merchant cohorts.'),
  provider(5, 'Sentinel Reporting Services Ltd (fictional)', 'Regulatory reporting bureau', 'Medium', [INST_IDS.delta, INST_IDS.aurora], 'Outsourced return preparation; validation failures still attributable to the filing institution (demo rule).'),
]

// ---------------------------------------------------------------------------
// §13.2 Interbank & interconnectedness (fictional demo exposures, MRD m)
// ---------------------------------------------------------------------------

const interbank = (
  n: number,
  fromId: string,
  toId: string,
  amountMM: string,
  kind: InterbankExposure['kind'],
  note?: string,
): InterbankExposure => ({ id: demoUuid(125, n), fromInstitutionId: fromId, toInstitutionId: toId, amountMM, kind, note })

export const INTERBANK_EXPOSURES: InterbankExposure[] = [
  interbank(1, INST_IDS.meridian, INST_IDS.northstar, '420.0', 'Interbank placement', 'Short-term placement; within the demo counterparty limit.'),
  interbank(2, INST_IDS.northstar, INST_IDS.meridian, '260.0', 'Correspondent balance', 'Trade-settlement balances.'),
  interbank(3, INST_IDS.sentinel, INST_IDS.meridian, '310.0', 'Interbank placement', 'Custody float placement.'),
  interbank(4, INST_IDS.aurora, INST_IDS.vanguard, '180.0', 'Syndicated participation', 'Contagion channel watched under SR-2026-001 — Vanguard restructuring.'),
  interbank(5, INST_IDS.delta, INST_IDS.vanguard, '95.0', 'Syndicated participation', 'Contagion channel watched under SR-2026-001.'),
  interbank(6, INST_IDS.meridian, INST_IDS.vanguard, '240.0', 'Correspondent balance', 'Largest demo exposure to the distressed counterparty (SR-2026-001).'),
  interbank(7, INST_IDS.unity, INST_IDS.northstar, '60.0', 'Interbank placement', 'Non-interest liquidity placement (profit-sharing demo structure).'),
  interbank(8, INST_IDS.crestline, INST_IDS.meridian, '130.0', 'Correspondent balance', 'PSB float held with the settlement bank.'),
]

// ---------------------------------------------------------------------------
// §13.2 Systemic-risk watchlist
// ---------------------------------------------------------------------------

export const SYSTEMIC_RISK_WATCHLIST: SystemicRiskEntry[] = [
  {
    id: demoUuid(126, 1),
    reference: 'SR-2026-001',
    title: 'Contagion from the Vanguard Regional Bank restructuring',
    domain: 'Institution distress',
    likelihood: 'Medium',
    impact: 'Severe',
    severity: 'Critical',
    status: 'Mitigating',
    description:
      'Vanguard operates under licence suspension (SAN-2026-001) with a two-tranche recapitalisation running through CAP-2026-007. Demo interbank exposures total MRD 515 m across Aurora, Delta and Meridian; a disorderly wind-down would transmit through those lines and the shared construction-sector book (illustrative figures).',
    indicators: [
      'Counterparty interbank exposures above the demo MRD 100 m line',
      'Monthly MPR-09 capital reporting (SUB-2026-0143 rejected; November resubmission awaiting review)',
      'LCR contained at 88% inside the restructuring perimeter',
      'Construction-sector NPL trend (9.8% demo figure, rising)',
    ],
    mitigation:
      'Enforcement case ENF-2026-002 monitoring, monthly supervisory reporting, tranche-evidence legal review and macroprudential scenario MPS-2026-001 rehearsing the wind-down channel.',
    relatedRefs: ['ENF-2026-002', 'SAN-2026-001', 'CAP-2026-007', 'SUB-2026-0143', 'EWA-2026-008', 'MPS-2026-001'],
    sourceLinks: [
      src('enforcement', 'ENF-2026-002', 'Vanguard restructuring case'),
      src('sanction', 'SAN-2026-001', 'Licence suspension (demo)'),
      src('corrective-action', 'CAP-2026-007', 'Capital restoration plan'),
      src('return-submission', 'SUB-2026-0143', 'Rejected MPR-09 capital return'),
      src('alert', 'EWA-2026-008', 'Sustained CAR breach alert'),
    ],
    raisedDate: iso(2026, 9, 15),
    lastReviewed: iso(2026, 11, 10),
  },
  {
    id: demoUuid(126, 2),
    reference: 'SR-2026-002',
    title: 'Common core-banking and agent-network provider concentration',
    domain: 'Third-party concentration',
    likelihood: 'Medium',
    impact: 'High',
    severity: 'High',
    status: 'Escalated',
    description:
      'The fictional CoreBank Systems Ltd platform runs the core of four demo institutions and PaySwitch Nexus Ltd the agent network of three. A multi-day outage at either provider would simultaneously impair payments, deposit intake and regulatory reporting (Q4 2026 cyber thematic; scenario MPS-2026-002).',
    indicators: [
      'Provider criticality tier and dependent-institution count',
      'Crestline incident-response gaps (FND-2026-066) and agent-network controls (FND-2026-062)',
      'Assurance-report coverage under CAP-2026-008',
    ],
    mitigation:
      'Thematic cyber-resilience testing in the Q4 2026 cycle, exit/contingency-plan requirements in the demo framework, and provider-outage scenario MPS-2026-002.',
    relatedRefs: ['FND-2026-062', 'FND-2026-066', 'CAP-2026-008', 'EXM-2026-005', 'THC-2026-Q4', 'MPS-2026-002'],
    sourceLinks: [
      src('finding', 'FND-2026-062', 'Agent-network control gaps'),
      src('finding', 'FND-2026-066', 'Cyber incident-response gaps'),
      src('corrective-action', 'CAP-2026-008', 'Crestline cyber remediation plan'),
      src('examination', 'EXM-2026-005', 'Crestline cyber resilience review'),
      src('thematic-cycle', 'THC-2026-Q4', 'Q4 2026 thematic cycle'),
    ],
    raisedDate: iso(2026, 8, 12),
    lastReviewed: iso(2026, 11, 14),
  },
  {
    id: demoUuid(126, 3),
    reference: 'SR-2026-003',
    title: 'Merchant-bank wholesale funding tightening',
    domain: 'Funding stress',
    likelihood: 'Medium',
    impact: 'Medium',
    severity: 'Medium',
    status: 'Monitoring',
    description:
      'Demo MPR-04 data shows the merchant cohort funding growth with short-term wholesale lines. Northstar\'s LCR fell to 104.2% (EWA-2026-011) and is being restored under DIR-2026-002; a funding-market freeze would spread across the cohort (scenario MPS-2026-003).',
    indicators: [
      'LCR readings against the 110% demo watch level',
      'Wholesale-funding share in MPR-04 returns',
      'Early-warning alerts in the merchant cohort',
    ],
    mitigation:
      'DIR-2026-002 buffer restoration with monthly progress reporting, targeted examination EXM-2026-024, and cohort-wide watchlist monitoring.',
    relatedRefs: ['SUB-2026-0144', 'EWA-2026-011', 'DIR-2026-002', 'EXM-2026-024', 'MPS-2026-003'],
    sourceLinks: [
      src('return-submission', 'SUB-2026-0144', 'Northstar MPR-04 October 2026'),
      src('alert', 'EWA-2026-011', 'LCR amber early warning'),
      src('directive', 'DIR-2026-002', 'Liquidity buffer restoration directive'),
      src('examination', 'EXM-2026-024', 'Targeted liquidity examination'),
    ],
    raisedDate: iso(2026, 10, 5),
    lastReviewed: iso(2026, 11, 12),
  },
  {
    id: demoUuid(126, 4),
    reference: 'SR-2026-004',
    title: 'Spread of the structured-deposit laundering typology across the commercial cohort',
    domain: 'Financial crime',
    likelihood: 'High',
    impact: 'Medium',
    severity: 'High',
    status: 'Monitoring',
    description:
      'The typology detected in the Meridian back-test (fictional/anonymised sample cases) — cash placements structured just below the demo reporting threshold across multiple branches — is likely present wherever monitoring rules were not re-tuned after core migrations. The Q4 2026 thematic tests rule coverage portfolio-wide (ERT-2026-01).',
    indicators: [
      'STR volumes against structured-deposit alerts (demo ratio)',
      'Monitoring-rule tuning recency per institution',
      'Thematic back-test results across the commercial cohort',
    ],
    mitigation:
      'DIR-2026-004 remediation at Meridian (CAP-2026-003), portfolio-wide rule-coverage questionnaire in the Q4 2026 thematic cycle, and AML specialist assessments AMLA-2026-001/002.',
    relatedRefs: ['FND-2026-101', 'DIR-2026-004', 'CAP-2026-003', 'ENF-2026-001', 'THC-2026-Q4', 'ERT-2026-01'],
    sourceLinks: [
      src('finding', 'FND-2026-101', 'AML transaction monitoring gaps'),
      src('directive', 'DIR-2026-004', 'Meridian corrective directive'),
      src('enforcement', 'ENF-2026-001', 'Meridian enforcement case'),
      src('specialist-assessment', 'AMLA-2026-001', 'Meridian AML programme assessment'),
      src('specialist-assessment', 'AMLA-2026-002', 'Crestline Q4 thematic AML review'),
    ],
    raisedDate: iso(2026, 9, 25),
    lastReviewed: iso(2026, 11, 15),
  },
]

export const SYSTEMIC_RISK_ID_BY_REF: Record<string, string> = Object.fromEntries(
  SYSTEMIC_RISK_WATCHLIST.map((s) => [s.reference, s.id]),
)

// ---------------------------------------------------------------------------
// §13.2 Macroprudential scenarios (illustrative simulated impacts only)
// ---------------------------------------------------------------------------

export const MACROPRUDENTIAL_SCENARIOS: MacroprudentialScenario[] = [
  {
    id: demoUuid(127, 1),
    reference: 'MPS-2026-001',
    name: 'Disorderly wind-down of a distressed regional bank',
    description:
      'Simulates failure of the Vanguard restructuring with a disorderly wind-down: interbank lines frozen, construction-sector collateral haircuts and deposit confidence spillover to the regional cohort. Linked to SR-2026-001.',
    severity: 'Severe',
    assumptions: [
      'Interbank exposures to the failing institution written down 60% (demo assumption)',
      'Construction-sector NPLs rise 4.5 pp across exposed lenders',
      'Deposit outflow of 8% at the two smallest regional lenders over 30 days',
      'No fiscal backstop beyond the demo liquidity facility',
    ],
    impacts: [
      { metric: 'Aggregate CAR (asset-weighted, demo)', baseline: '13.9%', stressed: '12.6%', delta: '-1.3 pp' },
      { metric: 'Aggregate NPL (demo)', baseline: '4.8%', stressed: '6.9%', delta: '+2.1 pp' },
      { metric: 'Institutions below the 10% demo CAR minimum', baseline: '1', stressed: '3', delta: '+2' },
    ],
    relatedRefs: ['SR-2026-001', 'ENF-2026-002', 'SUB-2026-0143'],
    sourceLinks: [
      src('enforcement', 'ENF-2026-002', 'Vanguard restructuring case'),
      src('return-submission', 'SUB-2026-0143', 'Rejected MPR-09 capital return'),
    ],
    status: 'Run (demo)',
    lastRunAt: isoDateTime(-12, 11, 0),
  },
  {
    id: demoUuid(127, 2),
    reference: 'MPS-2026-002',
    name: 'Multi-day outage at a critical third-party provider',
    description:
      'Simulates a five-day outage at the fictional CoreBank Systems Ltd platform plus a correlated PaySwitch Nexus degradation: payments and reporting impaired at up to five institutions simultaneously. Linked to SR-2026-002 and the Q4 2026 cyber thematic.',
    severity: 'Adverse',
    assumptions: [
      'Core platform unavailable 5 business days; agent network degraded 3 days',
      'Manual fallback covers 40% of payment volume (demo assumption)',
      'Return filing deadlines missed by two dependent institutions',
    ],
    impacts: [
      { metric: 'Institutions with impaired payments (demo)', baseline: '0', stressed: '5', delta: '+5' },
      { metric: 'Estimated demo transaction backlog', baseline: '—', stressed: '1.8 m txns', delta: 'backlog' },
      { metric: 'Operational-risk loss estimate (demo MRD)', baseline: '—', stressed: '310 m', delta: 'loss event' },
    ],
    relatedRefs: ['SR-2026-002', 'FND-2026-062', 'FND-2026-066', 'THC-2026-Q4'],
    sourceLinks: [
      src('finding', 'FND-2026-066', 'Cyber incident-response gaps'),
      src('thematic-cycle', 'THC-2026-Q4', 'Q4 2026 thematic cycle'),
    ],
    status: 'Run (demo)',
    lastRunAt: isoDateTime(-9, 15, 0),
  },
  {
    id: demoUuid(127, 3),
    reference: 'MPS-2026-003',
    name: 'Wholesale funding market freeze for merchant banks',
    description:
      'Simulates a 90-day freeze in short-term wholesale funding with a rating downgrade trigger for the merchant cohort; LCRs converge toward the demo minimum while deposit flight stays contained. Linked to SR-2026-003.',
    severity: 'Adverse',
    assumptions: [
      'Wholesale rollover rates fall to 35% (demo assumption)',
      'LCR buffers drawn to meet settlement outflows',
      'DIR-2026-002 restoration path paused during the freeze',
    ],
    impacts: [
      { metric: 'Merchant-cohort LCR (demo)', baseline: '112%', stressed: '96%', delta: '-16 pp' },
      { metric: 'Institutions below the 100% demo LCR minimum', baseline: '0', stressed: '2', delta: '+2' },
      { metric: 'Aggregate liquidity buffer drawdown (demo MRD)', baseline: '—', stressed: '740 m', delta: 'drawdown' },
    ],
    relatedRefs: ['SR-2026-003', 'EWA-2026-011', 'SUB-2026-0144', 'DIR-2026-002'],
    sourceLinks: [
      src('alert', 'EWA-2026-011', 'LCR amber early warning'),
      src('directive', 'DIR-2026-002', 'Liquidity buffer restoration directive'),
    ],
    status: 'Draft',
  },
]

export const SCENARIO_ID_BY_REF: Record<string, string> = Object.fromEntries(
  MACROPRUDENTIAL_SCENARIOS.map((s) => [s.reference, s.id]),
)

// ---------------------------------------------------------------------------
// §13.2 Intelligence reports (register for the Intelligence Reports tab)
// ---------------------------------------------------------------------------

export const INTELLIGENCE_REPORTS: IntelligenceReport[] = [
  {
    id: demoUuid(131, 1),
    reference: 'IR-2026-003',
    title: 'Financial Stability Insight Brief — Q3 2026',
    theme: 'Industry stability',
    period: 'Q3 2026',
    status: 'Published (demo)',
    summary:
      'Quarterly insight brief over the demo portfolio: aggregate capital held up while liquidity readings drifted down at the merchant cohort and one regional bank entered restructuring. Published in the prototype session only (demo).',
    highlights: [
      'Aggregate CAR stable above the 10% demo minimum excluding Vanguard',
      'Merchant-cohort LCR drift triggered EWA-2026-011 and DIR-2026-002',
      'Vanguard restructuring moved to enforcement (ENF-2026-002)',
    ],
    sourceLinks: [
      src('alert', 'EWA-2026-011', 'LCR amber early warning'),
      src('enforcement', 'ENF-2026-002', 'Vanguard restructuring case'),
    ],
    generatedByName: 'Daniel Adeyemi',
    generatedAt: isoDateTime(-48, 10, 0),
    generationNote: 'Published (demo): prototype-session artefact; no real brief was produced or distributed (§17.4).',
    createdAt: iso(2026, 10, 3),
  },
  {
    id: demoUuid(131, 2),
    reference: 'IR-2026-004',
    title: 'Peer Benchmarking: Payment Service Banks 2026',
    theme: 'Peer benchmarking',
    period: 'Q3 2026',
    status: 'Published (demo)',
    summary:
      'Benchmarking note over the demo PSB cohort (Crestline and the fictional peer set): rapid balance-sheet growth against thin capital buffers and heavy agent-network dependency. Published in the prototype session only (demo).',
    highlights: [
      'PSB cohort CAR median below the all-institution median (demo figures)',
      'Agent-network concentration flagged ahead of the Q4 cyber thematic',
      'Confidentiality suppression applied to single-member category groups',
    ],
    sourceLinks: [
      src('examination', 'EXM-2026-005', 'Crestline cyber resilience review'),
      src('thematic-cycle', 'THC-2026-Q4', 'Q4 2026 thematic cycle'),
    ],
    generatedByName: 'Fatima Bello',
    generatedAt: isoDateTime(-33, 14, 0),
    generationNote: 'Published (demo): prototype-session artefact (§17.4).',
    createdAt: iso(2026, 10, 18),
  },
  {
    id: demoUuid(131, 3),
    reference: 'IR-2026-005',
    title: 'Q4 2026 Thematic Intelligence Brief — AML & cyber resilience (outline)',
    theme: 'Q4 2026 thematic cycle',
    period: 'Q4 2026',
    status: 'Draft',
    summary:
      'Draft outline for the thematic brief anchored to THC-2026-Q4: structured-deposit typology spread (ERT-2026-01/SR-2026-004) and critical third-party concentration (ERT-2026-02/SR-2026-002). All narrative content is fictional/anonymised demo text.',
    highlights: [
      'Theme 1 — monitoring-rule coverage across the commercial cohort',
      'Theme 2 — provider concentration and outage scenario MPS-2026-002',
      'Feeds the industry risk report RPT-2026-009',
    ],
    sourceLinks: [
      src('thematic-cycle', 'THC-2026-Q4', 'Q4 2026 thematic cycle'),
      src('specialist-assessment', 'AMLA-2026-002', 'Crestline Q4 thematic AML review'),
      src('specialist-assessment', 'CYBA-2026-001', 'Crestline cyber assessment'),
    ],
    createdAt: iso(2026, 11, 5),
  },
]

export const INTELLIGENCE_REPORT_ID_BY_REF: Record<string, string> = Object.fromEntries(
  INTELLIGENCE_REPORTS.map((r) => [r.reference, r.id]),
)

// ---------------------------------------------------------------------------
// §13.3 Peer groups
// ---------------------------------------------------------------------------

const peerGroup = (
  n: number,
  reference: string,
  name: string,
  basis: PeerGroup['basis'],
  description: string,
  memberInstitutionIds: string[],
): PeerGroup => ({ id: demoUuid(128, n), reference, name, basis, description, memberInstitutionIds })

export const PEER_GROUPS: PeerGroup[] = [
  peerGroup(1, 'PG-ALL', 'All supervised institutions', 'Jurisdiction', 'Full demo portfolio — every supervised institution in the jurisdiction.', INSTITUTIONS.map((i) => i.id)),
  peerGroup(2, 'PG-LARGE', 'Large institutions (assets ≥ MRD 1.5 bn)', 'Size', 'Top-tier balance sheets: Meridian, Northstar, Sentinel and Vanguard (demo size bands).', [INST_IDS.meridian, INST_IDS.northstar, INST_IDS.sentinel, INST_IDS.vanguard]),
  peerGroup(3, 'PG-MID', 'Mid-tier institutions (MRD 0.5–1.5 bn)', 'Size', 'Aurora and Unity (demo size bands).', [INST_IDS.aurora, INST_IDS.unity]),
  peerGroup(4, 'PG-SMALL', 'Small & niche institutions (< MRD 0.5 bn)', 'Size', 'Crestline and Delta (demo size bands).', [INST_IDS.crestline, INST_IDS.delta]),
  peerGroup(5, 'PG-COMM', 'Commercial banks (category)', 'Category', 'Single-member demo category group — used to show the §13.3 confidentiality suppression rule.', [INST_IDS.meridian]),
  peerGroup(6, 'PG-RETAIL', 'Retail deposit-funded business models', 'Business model', 'Institutions primarily funded by retail deposits: Meridian, Unity, Aurora, Delta and Vanguard (demo classification).', [INST_IDS.meridian, INST_IDS.unity, INST_IDS.aurora, INST_IDS.delta, INST_IDS.vanguard]),
  peerGroup(7, 'PG-SIB', 'Systemically important institutions (demo tiering)', 'Systemic importance', 'Institutions whose distress would transmit through the demo interbank map: Meridian, Northstar, Sentinel and Vanguard.', [INST_IDS.meridian, INST_IDS.northstar, INST_IDS.sentinel, INST_IDS.vanguard]),
]

export const PEER_GROUP_ID_BY_REF: Record<string, string> = Object.fromEntries(
  PEER_GROUPS.map((g) => [g.reference, g.id]),
)

// ---------------------------------------------------------------------------
// §13.4 AI supervisory assistant — prompts, scripts and seeded history
// ---------------------------------------------------------------------------

/** Permanent honesty label on every assistant message (§17.4). */
export const AI_DEMO_LABEL = 'Demo AI response'

/** Disclaimer rendered under every assistant message (§13.4 hard rule). */
export const AI_DISCLAIMER =
  'Simulated prototype text — there is NO real AI model behind this response. It is not verified legal interpretation and not actual institution analysis; a future implementation must enforce retrieval permissions and human approval (§13.4). Stored for this browser session only (§17.4).'

const prompt = (
  n: number,
  capability: AiCapability,
  label: string,
  promptText: string,
  contextHint: string,
): AiSuggestedPrompt => ({ id: demoUuid(129, n), capability, label, prompt: promptText, contextHint })

export const AI_SUGGESTED_PROMPTS: AiSuggestedPrompt[] = [
  prompt(1, 'summarise-framework', 'Summarise a regulatory framework', 'Summarise the key obligations of MBA/AML/2023 for a commercial bank transaction-monitoring function.', 'MBA/AML/2023'),
  prompt(2, 'draft-examination-programme', 'Draft an examination programme', 'Draft an examination programme outline for the Q4 2026 thematic cycle (AML transaction monitoring & cyber resilience).', 'THC-2026-Q4'),
  prompt(3, 'analyse-prudential-trends', 'Analyse sample prudential trends', 'Analyse Northstar Merchant Bank liquidity trends over the last four demo quarters.', 'Northstar / LCR'),
  prompt(4, 'explain-alert', 'Explain an early warning alert', 'Explain early warning alert EWA-2026-011 and what triggered it.', 'EWA-2026-011'),
  prompt(5, 'draft-finding', 'Draft a finding from supplied evidence', 'Draft a five-Cs finding from the supplied back-test evidence EV-2026-110 (structured-deposit sample, fictional/anonymised).', 'EV-2026-110'),
  prompt(6, 'summarise-examination', 'Summarise examination results', 'Summarise the results of examination EXM-2026-014 for a supervision committee briefing.', 'EXM-2026-014'),
  prompt(7, 'review-remediation-evidence', 'Review remediation evidence', 'Review the remediation evidence status of CAP-2026-003 and list what remains outstanding.', 'CAP-2026-003'),
]

export interface AiScriptResult {
  content: string
  draftAnalysis?: string
  /** Source specs — the repository resolves ids/links via resolveStoryLink. */
  sources: Array<{ kind: ReportSourceRef['kind']; ref: string; label: string }>
}

/**
 * Scripted (canned) responses per capability — the prototype performs NO
 * real inference or retrieval. `{institution}` and `{period}` are
 * interpolated from the context selector by the repository.
 */
export const AI_RESPONSE_SCRIPTS: Record<AiCapability, AiScriptResult> = {
  'summarise-framework': {
    content:
      'Demo summary of MBA/AML/2023 (fictional framework) for a commercial-bank transaction-monitoring function:\n\n1. Rule coverage (§6.3) — monitoring rules must cover known typologies, including structured activity below the reporting threshold, and be re-tuned after core-system changes.\n2. Tuning governance — a standing committee must own threshold calibration with minuted periodic reviews.\n3. CDD refresh (§4.1) — high-risk relationships require periodic refresh within the demo 18-month standard.\n4. STR quality — back-testing of missed alerts is expected evidence of effectiveness.\n\nThis simulated summary cites the demo framework library only and is NOT legal interpretation.',
    draftAnalysis:
      'Draft framework-summary note (demo): map each obligation to the institution monitoring inventory; flag the re-tuning-after-migration obligation, which drove FND-2026-101 at Meridian after the 2025 core migration. Human approval required before any use.',
    sources: [
      { kind: 'framework', ref: 'MBA/AML/2023 §6.3', label: 'Transaction monitoring requirement (demo framework library)' },
      { kind: 'framework', ref: 'MBA/AML/2023 §4.1', label: 'Customer due diligence requirement (demo framework library)' },
      { kind: 'finding', ref: 'FND-2026-101', label: 'Live example: monitoring gaps finding' },
    ],
  },
  'draft-examination-programme': {
    content:
      'Demo draft programme for the Q4 2026 thematic cycle ({period}), covering AML transaction monitoring and cyber resilience:\n\nModule A — Monitoring-rule coverage: sample alert dispositions, re-tuning evidence after core migrations, committee minutes.\nModule B — Structured-activity detection: back-test a sample period for the below-threshold typology (fictional/anonymised cases only).\nModule C — Cyber governance: incident-response testing, third-party assurance for critical providers (fictional CoreBank Systems / PaySwitch Nexus).\nModule D — Agent-network controls (PSB cohort): reconciliation, cash-limit and dispute-handling controls.\n\nEach module lists procedures, evidence expectations and the demo requirement citations it discharges. This outline is simulated text for the prototype — a real programme must be built and approved in the Examination Library.',
    draftAnalysis:
      'Draft programme outline (demo): four modules mapped to MBA/AML/2023 §6.3/§4.1 and MBA/CYB/2025 §3.1/§5.2; suggested anchors EXM-2026-014 (AML) and EXM-2026-005 (cyber). Route through the Examination Library approval lifecycle before use — human approval required.',
    sources: [
      { kind: 'thematic-cycle', ref: 'THC-2026-Q4', label: 'Q4 2026 thematic cycle' },
      { kind: 'examination', ref: 'EXM-2026-014', label: 'Meridian AML targeted examination' },
      { kind: 'examination', ref: 'EXM-2026-005', label: 'Crestline cyber resilience review' },
      { kind: 'framework', ref: 'MBA/CYB/2025 §3.1', label: 'Cyber risk-management requirement (demo library)' },
    ],
  },
  'analyse-prudential-trends': {
    content:
      'Demo trend read for {institution} over the last four quarters (illustrative figures from the prototype dataset):\n\n- Liquidity: LCR drifted down to 104.2% in the October MPR-04 return (SUB-2026-0144) — below the 110% demo watch level, above the 100% minimum; validation warnings accompanied the filing.\n- Capital: stable and well above the 10% demo minimum.\n- Asset quality: NPL steady in the low single digits (demo figures).\n\nThe liquidity drift already triggered EWA-2026-011, restoration directive DIR-2026-002 and targeted examination EXM-2026-024. This is a simulated reading of demo data, not verified analysis of a real institution.',
    draftAnalysis:
      'Draft trend note (demo): watch the wholesale-funding share in monthly MPR-04 filings; confirm the DIR-2026-002 buffer-restoration path before downgrading the alert. Figures are illustrative demo data; human review required.',
    sources: [
      { kind: 'return-submission', ref: 'SUB-2026-0144', label: 'Northstar MPR-04 October 2026 (LCR 104.2%)' },
      { kind: 'alert', ref: 'EWA-2026-011', label: 'LCR amber early warning' },
      { kind: 'directive', ref: 'DIR-2026-002', label: 'Liquidity buffer restoration directive' },
      { kind: 'examination', ref: 'EXM-2026-024', label: 'Targeted liquidity examination' },
    ],
  },
  'explain-alert': {
    content:
      'Demo explanation of alert EWA-2026-011 ({institution}, {period}):\n\nTrigger — the October MPR-04 return (SUB-2026-0144) reported an LCR of 104.2%, the second consecutive reading below the 110% demo watch level, with validation warnings on the wholesale-funding lines.\nRule — the early-warning rule set (demo version) raises an amber liquidity alert on two consecutive sub-watch-level readings.\nContext — wholesale funding concentration rose while the buffer restoration directive DIR-2026-002 was already in force; the alert converted into targeted examination EXM-2026-024.\n\nThis explanation is simulated from the demo record graph — it is not verified analysis and carries no supervisory decision.',
    sources: [
      { kind: 'alert', ref: 'EWA-2026-011', label: 'The alert record itself' },
      { kind: 'return-submission', ref: 'SUB-2026-0144', label: 'Source return (LCR 104.2%)' },
      { kind: 'directive', ref: 'DIR-2026-002', label: 'Related restoration directive' },
      { kind: 'examination', ref: 'EXM-2026-024', label: 'Converted targeted examination' },
    ],
  },
  'draft-finding': {
    content:
      'Demo five-Cs finding drafted from the supplied evidence (EV-2026-110 back-test sample — fictional/anonymised):\n\nCondition — transaction-monitoring rules did not alert on 14 structured-deposit patterns in the Jan–Sep 2026 sample period.\nCriteria — MBA/AML/2023 §6.3 requires rule coverage of known typologies, re-tuned after core-system changes.\nCause — monitoring thresholds were never re-tuned after the 2025 core-banking migration; the tuning committee lapsed.\nConsequence — potential missed suspicious-activity reporting; supervisory escalation to enforcement (demo chain ENF-2026-001).\nCorrective action — re-tuned rules, reinstated committee, back-test and closure evidence pack under CAP-2026-003.\n\nThis draft mirrors the live demo finding FND-2026-101 and is simulated text — a real finding must be raised, reviewed and approved through the Findings workflow.',
    draftAnalysis:
      'Draft finding text (demo): five Cs populated from EV-2026-110 with criteria MBA/AML/2023 §6.3; suggested rating High, owner AML function, CAP linkage CAP-2026-003. Raise through the Findings register — human review and approval required.',
    sources: [
      { kind: 'evidence', ref: 'EV-2026-110', label: 'Supplied back-test evidence (demo record)' },
      { kind: 'finding', ref: 'FND-2026-101', label: 'The live finding this draft mirrors' },
      { kind: 'framework', ref: 'MBA/AML/2023 §6.3', label: 'Criteria citation (demo framework library)' },
      { kind: 'corrective-action', ref: 'CAP-2026-003', label: 'Remediation plan' },
    ],
  },
  'summarise-examination': {
    content:
      'Demo committee summary of EXM-2026-014 ({institution}, {period}) — AML/CFT targeted examination:\n\nScope — transaction monitoring, CDD refresh and STR quality; sample period Jan–Sep 2026 (fictional/anonymised cases).\nResults — two significant findings: monitoring-rule gaps (FND-2026-101, High) and CDD refresh backlog (FND-2026-107); rule coverage failed the below-threshold typology back-test.\nAction chain — CAP-2026-003 opened; deadline passed with milestones outstanding; escalated to enforcement ENF-2026-001, corrective directive DIR-2026-004 issued after authorised approval; monetary penalty SAN-2026-002 remains a proposal only.\nStatus — re-tuned rules verified; committee reinstatement and back-test outstanding; extension request pending.\n\nSimulated summary of demo records — never a substitute for the approved examination report RPT-2026-014.',
    draftAnalysis:
      'Draft committee brief (demo): headline, action chain and open items as above; attach RPT-2026-014 when approved. Human approval required before circulation.',
    sources: [
      { kind: 'examination', ref: 'EXM-2026-014', label: 'The examination record' },
      { kind: 'finding', ref: 'FND-2026-101', label: 'Monitoring-rule gaps finding' },
      { kind: 'enforcement', ref: 'ENF-2026-001', label: 'Enforcement case' },
      { kind: 'directive', ref: 'DIR-2026-004', label: 'Corrective directive' },
    ],
  },
  'review-remediation-evidence': {
    content:
      'Demo evidence review of CAP-2026-003 ({institution}, {period}):\n\nReceived — re-tuned monitoring-rule deployment pack and UAT output (verified in the 27 Oct monitoring note); STR volumes recovering.\nOutstanding — minuted AML tuning-committee meeting, the Jan–Sep 2026 missed-STR back-test report and the closure evidence pack; an extension request is pending decision under DIR-2026-004.\nAssessment — evidence quality is adequate for the deployed rules but the plan is past its 2 Nov deadline with two required actions open; enforcement monitoring records a Breach assessment.\n\nSimulated review of the demo remediation record — closure decisions remain exclusively with authorised regulator roles (§7.8).',
    draftAnalysis:
      'Draft review note (demo): two of four milestones evidenced; recommend deciding the pending extension before the next monitoring cycle. Human decision required — this text has no supervisory effect.',
    sources: [
      { kind: 'corrective-action', ref: 'CAP-2026-003', label: 'The remediation plan record' },
      { kind: 'directive', ref: 'DIR-2026-004', label: 'Directive with the pending extension request' },
      { kind: 'evidence', ref: 'EV-2026-110', label: 'Back-test evidence (demo record)' },
    ],
  },
}

// ---------------------------------------------------------------------------
// §13.4 Seeded conversation history (access-controlled demo records)
// ---------------------------------------------------------------------------

const aiMsg = (
  n: number,
  role: 'user' | 'assistant',
  content: string,
  at: string,
  extra: Partial<AiConversation['messages'][number]> = {},
): AiConversation['messages'][number] => ({
  id: demoUuid(134, n),
  role,
  content,
  at,
  ...extra,
})

export const AI_CONVERSATIONS: AiConversation[] = [
  {
    id: demoUuid(130, 1),
    title: 'Meridian AML examination — committee summary',
    createdAt: isoDateTime(-9, 9, 15),
    userName: 'Amara Osei',
    institutionId: INST_IDS.meridian,
    examinationRef: 'EXM-2026-014',
    subject: 'Summarise examination results',
    messages: [
      aiMsg(1, 'user', 'Summarise the results of examination EXM-2026-014 for a supervision committee briefing.', isoDateTime(-9, 9, 15), { userName: 'Amara Osei' }),
      aiMsg(2, 'assistant', AI_RESPONSE_SCRIPTS['summarise-examination'].content.replace('{institution}', 'Meridian Commercial Bank').replace('{period}', 'Q4 2026'), isoDateTime(-9, 9, 15), {
        demoAiLabel: AI_DEMO_LABEL,
        disclaimer: AI_DISCLAIMER,
        capability: 'summarise-examination',
        draftAnalysis: AI_RESPONSE_SCRIPTS['summarise-examination'].draftAnalysis,
        sources: AI_RESPONSE_SCRIPTS['summarise-examination'].sources.map((s, i) => ({
          ...s,
          id: demoUuid(135, i + 1),
          link: resolveStoryLink(s.kind, s.ref),
          note: 'Simulated retrieval — demo record, no real search was performed.',
        })),
      }),
    ],
  },
  {
    id: demoUuid(130, 2),
    title: 'Northstar LCR alert explanation',
    createdAt: isoDateTime(-16, 14, 40),
    userName: 'Fatima Bello',
    institutionId: INST_IDS.northstar,
    examinationRef: undefined,
    subject: 'Explain an early warning alert',
    messages: [
      aiMsg(3, 'user', 'Explain early warning alert EWA-2026-011 and what triggered it.', isoDateTime(-16, 14, 40), { userName: 'Fatima Bello' }),
      aiMsg(4, 'assistant', AI_RESPONSE_SCRIPTS['explain-alert'].content.replace('{institution}', 'Northstar Merchant Bank').replace('{period}', 'Q4 2026'), isoDateTime(-16, 14, 41), {
        demoAiLabel: AI_DEMO_LABEL,
        disclaimer: AI_DISCLAIMER,
        capability: 'explain-alert',
        sources: AI_RESPONSE_SCRIPTS['explain-alert'].sources.map((s, i) => ({
          ...s,
          id: demoUuid(136, i + 1),
          link: resolveStoryLink(s.kind, s.ref),
          note: 'Simulated retrieval — demo record, no real search was performed.',
        })),
      }),
    ],
  },
]

// ---------------------------------------------------------------------------
// Named story anchors (spread into storyRefs.STORY by the next unit)
// ---------------------------------------------------------------------------

export const INTELLIGENCE_STORY = {
  /** Q4 2026 thematic cycle (AML & cyber resilience) — shared §13 anchor. */
  thematicCycleId: THEMATIC_CYCLE.id,
  /** Meridian AML examination report, in review (Journey C artefact). */
  meridianAmlReportId: REPORT_ID_BY_REF['RPT-2026-014'],
  /** Vanguard capital adequacy report, approved. */
  vanguardCapitalReportId: REPORT_ID_BY_REF['RPT-2026-011'],
  /** Northstar prudential compliance report — Generated (demo). */
  northstarPrudentialReportId: REPORT_ID_BY_REF['RPT-2026-002'],
  /** Industry risk report for the Q4 2026 thematic cycle (draft). */
  industryRiskReportId: REPORT_ID_BY_REF['RPT-2026-009'],
  /** FSIB Q3 2026 intelligence brief — Published (demo). */
  fsibQ3ReportId: INTELLIGENCE_REPORT_ID_BY_REF['IR-2026-003'],
  /** Q4 thematic intelligence brief outline (draft; Journey E step 6 shape). */
  thematicBriefId: INTELLIGENCE_REPORT_ID_BY_REF['IR-2026-005'],
  /** Systemic watchlist: Vanguard contagion entry. */
  systemicVanguardId: SYSTEMIC_RISK_ID_BY_REF['SR-2026-001'],
  /** Systemic watchlist: third-party concentration entry. */
  systemicProviderId: SYSTEMIC_RISK_ID_BY_REF['SR-2026-002'],
  /** Macroprudential scenario: disorderly wind-down (Journey E step 5). */
  vanguardContagionScenarioId: SCENARIO_ID_BY_REF['MPS-2026-001'],
  /** Large-institution peer group (Journey E steps 2–3). */
  largePeerGroupId: PEER_GROUP_ID_BY_REF['PG-LARGE'],
  /** Seeded AI conversation on the Meridian AML examination. */
  seededAmlConversationId: AI_CONVERSATIONS[0].id,
} as const
