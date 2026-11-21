/**
 * Searchable demo entities (Spec §17.5 — derived from the one coherent
 * dataset so global search always matches the live records). Consumed only
 * by the mock search service.
 */
import { DIRECTIVES, SANCTIONS } from '@/mocks/fixtures/enforcement.fixture'
import {
  INTELLIGENCE_REPORTS,
  MACROPRUDENTIAL_SCENARIOS,
  PEER_GROUPS,
  SUPERVISORY_REPORTS,
  SYSTEMIC_RISK_WATCHLIST,
  THEMATIC_CYCLE,
} from '@/mocks/fixtures/intelligence.fixture'
import { INSTITUTIONS } from '@/mocks/fixtures/institutions.fixture'
import {
  REGULATORY_CORRESPONDENCE,
  REGULATORY_FRAMEWORKS,
  REGULATORY_OBLIGATIONS,
} from '@/mocks/fixtures/regulatory.fixture'
import {
  SPECIALIST_ASSESSMENTS,
  SPECIALIST_DOMAINS,
} from '@/mocks/fixtures/specialist.fixture'
import {
  ENFORCEMENT_CASES,
  EXAMINATIONS,
  FINDINGS,
  RETURN_SUBMISSIONS,
} from '@/mocks/fixtures/supervision.fixture'
import type { SearchResultItem } from '@/services/contracts/SearchService'

const instName = (id: string): string =>
  INSTITUTIONS.find((i) => i.id === id)?.tradingName ?? 'Unknown institution'

export const SEARCH_RECORDS: SearchResultItem[] = [
  ...INSTITUTIONS.map((i): SearchResultItem => ({
    id: i.id,
    group: 'Institutions',
    title: i.tradingName,
    subtitle: `${i.code} · ${i.category} · Fictional demo institution`,
    path: `/app/institutions/${i.id}`,
  })),
  ...EXAMINATIONS.map((e): SearchResultItem => ({
    id: e.id,
    group: 'Examinations',
    title: `${e.reference} — ${e.type} examination`,
    subtitle: `${instName(e.institutionId)} · ${e.status} · Demo record`,
    path: `/app/examinations/${e.id}`,
  })),
  ...FINDINGS.map((f): SearchResultItem => ({
    id: f.id,
    group: 'Findings',
    title: `${f.reference} — ${f.title}`,
    subtitle: `${instName(f.institutionId)} · ${f.riskRating} risk · Demo record`,
    path: `/app/findings/${f.id}`,
  })),
  ...RETURN_SUBMISSIONS.map((r): SearchResultItem => ({
    id: r.id,
    group: 'Returns',
    title: `${r.returnCode} ${r.returnName} — ${r.period}`,
    subtitle: `${instName(r.institutionId)} · ${r.status} · Demo record`,
    path: `/app/returns/${r.id}`,
  })),
  // Phase 5A — directives and sanctions derive from the live fixtures so
  // global search always matches the one demo dataset.
  ...DIRECTIVES.map((d): SearchResultItem => ({
    id: d.id,
    group: 'Directives',
    title: `${d.reference} — ${d.title}`,
    subtitle: `${instName(d.institutionId)} · ${d.status} · Demo record`,
    path: `/app/directives?reference=${encodeURIComponent(d.reference)}`,
  })),
  ...ENFORCEMENT_CASES.map((c): SearchResultItem => ({
    id: c.id,
    group: 'Enforcement',
    title: `${c.reference} — ${c.title}`,
    subtitle: `${instName(c.institutionId)} · ${c.status} · Demo record`,
    path: `/app/enforcement/${c.id}`,
  })),
  ...SANCTIONS.map((s2): SearchResultItem => ({
    id: s2.id,
    group: 'Enforcement',
    title: `${s2.reference} — ${s2.type}`,
    subtitle: `${instName(s2.institutionId)} · ${s2.status} · Demo record`,
    path: `/app/sanctions?reference=${encodeURIComponent(s2.reference)}`,
  })),
  // Phase 5B — supervisory reports and intelligence reports derive from the
  // live fixtures; the Intelligence group covers the five §13 screens plus
  // the systemic-risk watchlist, macroprudential scenarios and the Q4 2026
  // thematic cycle.
  ...SUPERVISORY_REPORTS.map((r): SearchResultItem => ({
    id: r.id,
    group: 'Reports',
    title: `${r.reference} — ${r.title}`,
    subtitle: `${r.typeName} · ${r.period} · ${r.status} · Demo record`,
    path: `/app/reports?report=${encodeURIComponent(r.reference)}`,
  })),
  ...INTELLIGENCE_REPORTS.map((r): SearchResultItem => ({
    id: r.id,
    group: 'Reports',
    title: `${r.reference} — ${r.title}`,
    subtitle: `${r.theme} · ${r.period} · ${r.status} · Illustrative demo report`,
    path: `/app/intelligence?tab=intelligence-reports&ir=${encodeURIComponent(r.reference)}`,
  })),
  {
    id: 'intel-reports-screen',
    group: 'Intelligence',
    title: 'Supervisory Reports',
    subtitle: 'Report catalogue & builder · Illustrative demo module',
    path: '/app/reports',
  },
  {
    id: 'intel-industry',
    group: 'Intelligence',
    title: 'Industry Intelligence',
    subtitle: 'Industry aggregates & emerging themes · Illustrative demo module',
    path: '/app/intelligence',
  },
  {
    id: 'intel-peer-benchmarking',
    group: 'Intelligence',
    title: 'Peer Benchmarking',
    subtitle: 'Peer-group comparison · Illustrative demo module',
    path: '/app/peer-benchmarking',
  },
  {
    id: 'intel-systemic-risk',
    group: 'Intelligence',
    title: 'Systemic Risk',
    subtitle: 'Systemic-risk watchlist & scenarios · Illustrative demo module',
    path: '/app/systemic-risk',
  },
  {
    id: 'intel-ai-assistant',
    group: 'Intelligence',
    title: 'AI Supervisory Assistant',
    subtitle: 'Scripted demo assistant — every output labelled Demo AI response',
    path: '/app/ai-assistant',
  },
  ...SYSTEMIC_RISK_WATCHLIST.map((s): SearchResultItem => ({
    id: s.id,
    group: 'Intelligence',
    title: `${s.reference} — ${s.title}`,
    subtitle: `${s.domain} · ${s.severity} · ${s.status} · Demo systemic-risk entry`,
    path: `/app/systemic-risk?entry=${encodeURIComponent(s.reference)}`,
  })),
  ...MACROPRUDENTIAL_SCENARIOS.map((s): SearchResultItem => ({
    id: s.id,
    group: 'Intelligence',
    title: `${s.reference} — ${s.name}`,
    subtitle: `${s.severity} scenario · ${s.status} · Simulated demo impacts`,
    path: `/app/systemic-risk?scenario=${encodeURIComponent(s.reference)}`,
  })),
  {
    id: THEMATIC_CYCLE.id,
    group: 'Intelligence',
    title: `${THEMATIC_CYCLE.reference} — ${THEMATIC_CYCLE.title}`,
    subtitle: 'Q4 2026 thematic cycle · Fictional/anonymised demo content',
    path: '/app/intelligence?tab=intelligence-reports',
  },
  ...PEER_GROUPS.map((g): SearchResultItem => ({
    id: g.id,
    group: 'Intelligence',
    title: `${g.reference} — ${g.name}`,
    subtitle: `Peer group (${g.basis}) · ${g.memberInstitutionIds.length} members · Demo definition`,
    path: `/app/peer-benchmarking?group=${encodeURIComponent(g.reference)}`,
  })),
  // Prudential supervision (Phase 3B) — screens and story indicators.
  {
    id: 'pru-capital',
    group: 'Prudential',
    title: 'Capital Adequacy',
    subtitle: 'Prudential supervision · Illustrative demo module',
    path: '/app/prudential/capital',
  },
  {
    id: 'pru-credit',
    group: 'Prudential',
    title: 'Credit & Asset Quality',
    subtitle: 'Prudential supervision · Illustrative demo module',
    path: '/app/prudential/credit',
  },
  {
    id: 'pru-liquidity',
    group: 'Prudential',
    title: 'Liquidity & Treasury',
    subtitle: 'Prudential supervision · Illustrative demo module',
    path: '/app/prudential/liquidity',
  },
  {
    id: 'pru-stress-testing',
    group: 'Prudential',
    title: 'Stress Testing',
    subtitle: 'Prudential supervision · Illustrative demo scenarios only',
    path: '/app/prudential/stress-testing',
  },
  {
    id: 'pru-indicators',
    group: 'Prudential',
    title: 'Prudential Indicators',
    subtitle: 'Configurable indicator catalogue · Demo thresholds',
    path: '/app/prudential/indicators',
  },
  {
    id: 'pru-ind-car',
    group: 'Prudential',
    title: 'CAR — Capital Adequacy Ratio',
    subtitle: `Prudential indicator · ${instName(INSTITUTIONS[7].id)} breach story (EWA-2026-008)`,
    path: '/app/prudential/indicators?indicator=CAR',
  },
  {
    id: 'pru-ind-lcr',
    group: 'Prudential',
    title: 'LCR — Liquidity Coverage Ratio',
    subtitle: `Prudential indicator · ${instName(INSTITUTIONS[1].id)} amber story (EWA-2026-011)`,
    path: '/app/prudential/indicators?indicator=LCR',
  },
  {
    id: 'pru-ind-npl',
    group: 'Prudential',
    title: 'NPL — Non-Performing Loan Ratio',
    subtitle: `Prudential indicator · ${instName(INSTITUTIONS[0].id)} amber story (EWA-2026-013)`,
    path: '/app/prudential/indicators?indicator=NPL',
  },
  // Regulatory administration (Phase 4A) — screens plus the framework,
  // obligation and correspondence story records (§10).
  {
    id: 'reg-frameworks',
    group: 'Regulatory',
    title: 'Regulatory Frameworks',
    subtitle: 'Framework library · Illustrative demo module',
    path: '/app/regulatory/frameworks',
  },
  {
    id: 'reg-obligations',
    group: 'Regulatory',
    title: 'Regulatory Obligations',
    subtitle: 'Obligation register · Illustrative demo module',
    path: '/app/regulatory/obligations',
  },
  {
    id: 'reg-correspondence',
    group: 'Regulatory',
    title: 'Regulatory Correspondence',
    subtitle: 'Official correspondence register · Illustrative demo module',
    path: '/app/regulatory/correspondence',
  },
  ...REGULATORY_FRAMEWORKS.map((f): SearchResultItem => ({
    id: f.id,
    group: 'Regulatory',
    title: `${f.code} — ${f.name}`,
    subtitle: `${f.category} · ${f.status} · Demo framework`,
    path: `/app/regulatory/frameworks?framework=${encodeURIComponent(f.code)}`,
  })),
  ...REGULATORY_OBLIGATIONS.map((o): SearchResultItem => ({
    id: o.id,
    group: 'Regulatory',
    title: `${o.reference} — ${o.title}`,
    subtitle: `${o.responsibleDepartment} · ${o.frequency} · Demo obligation`,
    path: `/app/regulatory/obligations?obligation=${encodeURIComponent(o.reference)}`,
  })),
  ...REGULATORY_CORRESPONDENCE.map((c): SearchResultItem => ({
    id: c.id,
    group: 'Regulatory',
    title: `${c.reference} — ${c.subject}`,
    subtitle: `${instName(c.institutionId)} · ${c.type} · ${c.status} · Demo correspondence`,
    path: `/app/regulatory/correspondence?correspondence=${encodeURIComponent(c.reference)}`,
  })),
  // Phase 4B/4C — specialist supervision (§9): the six live domain screens
  // plus the seeded assessments (assessments flow automatically from the
  // specialist fixture, including the Phase-4C AML/operations/consumer rows).
  {
    id: 'spec-governance',
    group: 'Specialist',
    title: 'Corporate Governance',
    subtitle: 'Specialist supervision §9.1 · Illustrative demo module',
    path: '/app/specialist/governance',
  },
  {
    id: 'spec-erm',
    group: 'Specialist',
    title: 'Enterprise Risk Management',
    subtitle: 'Specialist supervision §9.2 · Illustrative demo module',
    path: '/app/specialist/erm',
  },
  {
    id: 'spec-cybersecurity',
    group: 'Specialist',
    title: 'IT & Cybersecurity',
    subtitle: 'Specialist supervision §9.3 · Illustrative demo module',
    path: '/app/specialist/cybersecurity',
  },
  {
    id: 'spec-aml',
    group: 'Specialist',
    title: 'AML/CFT/CPF',
    subtitle: 'Specialist supervision §9.4 · Illustrative demo module',
    path: '/app/specialist/aml',
  },
  {
    id: 'spec-operations',
    group: 'Specialist',
    title: 'Operations & Internal Controls',
    subtitle: 'Specialist supervision §9.5 · Illustrative demo module',
    path: '/app/specialist/operations',
  },
  {
    id: 'spec-consumer-protection',
    group: 'Specialist',
    title: 'Consumer Protection',
    subtitle: 'Specialist supervision §9.6 · Illustrative demo module',
    path: '/app/specialist/consumer-protection',
  },
  ...SPECIALIST_ASSESSMENTS.map((a): SearchResultItem => ({
    id: a.id,
    group: 'Specialist',
    title: `${a.reference} — ${a.title}`,
    subtitle: `${instName(a.institutionId)} · ${a.status} · Demo specialist assessment`,
    path: `${SPECIALIST_DOMAINS[a.domain]?.route ?? '/app/specialist'}?assessment=${encodeURIComponent(a.reference)}`,
  })),
]
