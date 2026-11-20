/**
 * Enforcement & supervisory intervention fixtures (Spec §12, Phase 5A).
 * Detail seeds extend the Phase-2A `ENFORCEMENT_CASES` summaries (same
 * pattern as `remediation.fixture.ts` over `CORRECTIVE_ACTIONS`) and add the
 * §12.3 directive and sanction/penalty registers. One coherent story-world
 * (Spec §17.5):
 *   Meridian   FND-2026-101 (approved) → ENF-2026-001 → DIR-2026-004 →
 *              CAP-2026-003 remediation → closure review; SAN-2026-002 is a
 *              DEMO PROPOSAL only (never presented as an authorised decision).
 *   Vanguard   EXM-2026-012 + EWA-2026-008 + SUB-2026-0143 → ENF-2026-002 →
 *              SAN-2026-001 licence suspension + CAP-2026-007 restructuring.
 *   Northstar  amber LCR (EWA-2026-011 watch level) → DIR-2026-002 liquidity
 *              buffer directive, acknowledged 12 Oct 2026.
 *   Delta      ENF-2025-001 closed historic formal warning (completed
 *              lifecycle for the register).
 * The CAP register (§12.3) is a supervisory view over the EXISTING
 * remediation data — no CAP records are duplicated here. All content is
 * fictional demo data; nothing real is issued or enforced.
 */
import { demoUuid, iso, isoDay, isoDateTime } from '@/mocks/fixtures/demoIds'
import { INST_IDS } from '@/mocks/fixtures/institutions.fixture'
import { ENFORCEMENT_CASES, FINDINGS } from '@/mocks/fixtures/supervision.fixture'
import type { EnforcementCase } from '@/types/supervision'
import type {
  EnforcementAuditEvent,
  EnforcementBasisItem,
  EnforcementCaseDetail,
  EnforcementMonitoringEntry,
  EnforcementReviewEvent,
  InstitutionResponseRecord,
  ProposedMeasure,
  SanctionPenalty,
  SupervisoryDirective,
} from '@/types/enforcement'

const findingIdByRef = (ref: string): string | undefined =>
  FINDINGS.find((f) => f.reference === ref)?.id

const at = (y: number, m: number, d: number, hh = 9, mm = 0): string =>
  `${iso(y, m, d)}T${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}:00Z`

// ---------------------------------------------------------------------------
// Case detail seeds (Spec §12.2), keyed by case reference
// ---------------------------------------------------------------------------

interface CaseSeed {
  measureType: EnforcementCaseDetail['measureType']
  severity: EnforcementCaseDetail['severity']
  stage: EnforcementCaseDetail['stage']
  responseDeadline?: string
  closedDate?: string
  findingRefs: string[]
  examinationRef?: string
  alertRefs: string[]
  directiveRefs: string[]
  sanctionRefs: string[]
  capRefs: string[]
  basis: Array<Omit<EnforcementBasisItem, 'id'>>
  proposedMeasure: ProposedMeasure
  reviews: Array<Omit<EnforcementReviewEvent, 'id'>>
  responses: Array<Omit<InstitutionResponseRecord, 'id'>>
  monitoring: Array<Omit<EnforcementMonitoringEntry, 'id'>>
  auditTrail: Array<Omit<EnforcementAuditEvent, 'id'>>
  closure?: EnforcementCaseDetail['closure']
}

const CASE_SEEDS: Record<string, CaseSeed> = {
  'ENF-2026-001': {
    measureType: 'Corrective Directive',
    severity: 'High',
    stage: 'Monitoring',
    responseDeadline: iso(2026, 11, 2),
    findingRefs: ['FND-2026-101'],
    examinationRef: 'EXM-2026-014',
    alertRefs: [],
    directiveRefs: ['DIR-2026-004'],
    sanctionRefs: ['SAN-2026-002'],
    capRefs: ['CAP-2026-003'],
    basis: [
      {
        citation: 'MBA/AML/2023 §6.3',
        description:
          'Transaction monitoring systems must be tuned to detect the structured-deposit typology; Meridian\'s rules were not re-tuned after the 2025 core-banking migration (demo basis).',
      },
      {
        citation: 'MBA/AML/2023 §4.1',
        description:
          'Customer due diligence must be refreshed for high-risk relationships within the demo 18-month standard; the CDD backlog is tracked as FND-2026-107.',
      },
    ],
    proposedMeasure: {
      measureType: 'Corrective Directive',
      severity: 'High',
      proposedAction:
        'Issue corrective directive DIR-2026-004 compelling re-tuned transaction-monitoring rules, a reinstated AML tuning committee, a Jan–Sep 2026 back-test for missed STRs and a closure evidence pack — tracked under CAP-2026-003 with a 21-day deadline.',
      evidenceRefs: ['EV-2026-110'],
      systemRecommendation:
        'Demo off-site surveillance flagged declining STR volumes against rising structured deposits at Meridian. This system recommendation supported — and did not replace — the authorised supervisory decision recorded in Reviews & Approvals (Spec §12.2).',
    },
    reviews: [
      {
        at: at(2026, 10, 12, 9, 30),
        actorName: 'Zainab Lawal',
        actorRoleLabel: 'Legal/Enforcement Officer',
        stage: 'Legal Review',
        decision: 'Submitted',
        comment: 'Case opened after CAP-2026-003 passed its deadline with milestones outstanding; legal basis MBA/AML/2023 §6.3/§4.1 (demo).',
      },
      {
        at: at(2026, 10, 13, 11, 0),
        actorName: 'Zainab Lawal',
        actorRoleLabel: 'Legal/Enforcement Officer',
        stage: 'Legal Review',
        decision: 'Cleared',
        comment: 'Legal review cleared the proposed corrective directive for authorised approval (demo).',
      },
      {
        at: at(2026, 10, 14, 15, 30),
        actorName: 'Amara Osei',
        actorRoleLabel: 'Director of Supervision',
        stage: 'Authorised Approval',
        decision: 'Approved',
        comment: 'Authorised approval granted; DIR-2026-004 may be issued. This approval — not any system recommendation — constitutes the enforcement decision (demo).',
      },
    ],
    responses: [
      {
        at: at(2026, 10, 16, 10, 15),
        respondedByName: 'Grace Mbeki (Meridian — institution portal)',
        respondedByOrg: 'Meridian Commercial Bank',
        position: 'Accepted',
        responseText:
          'Meridian accepts the directive. Re-tuned rules are deployed; committee reinstatement and the back-test are in progress. An extension request has been submitted for the remaining milestones (demo response).',
        committedDate: iso(2026, 11, 2),
      },
    ],
    monitoring: [
      {
        at: at(2026, 10, 27, 14, 0),
        byName: 'Hauwa Sadiq',
        note: 'Re-tuned monitoring rules verified in UAT output; STR volumes recovering. Committee minute and back-test still outstanding against the 2 Nov deadline (demo monitoring).',
        assessment: 'Concerns',
      },
      {
        at: isoDateTime(-3, 11, 0),
        byName: 'Hauwa Sadiq',
        note: 'Response deadline passed with two required actions open; extension request pending decision. Monetary penalty SAN-2026-002 remains a demo proposal only.',
        assessment: 'Breach',
      },
    ],
    auditTrail: [
      { at: at(2026, 10, 12, 9, 30), actorName: 'Zainab Lawal', actorRoleLabel: 'Legal/Enforcement Officer', action: 'Case opened', detail: 'Opened from the CAP-2026-003 Level-2 enforcement referral (demo).' },
      { at: at(2026, 10, 14, 15, 30), actorName: 'Amara Osei', actorRoleLabel: 'Director of Supervision', action: 'Measure approved', detail: 'Corrective directive authorised (demo).' },
      { at: at(2026, 10, 14, 16, 0), actorName: 'Zainab Lawal', actorRoleLabel: 'Legal/Enforcement Officer', action: 'Directive issued', detail: 'DIR-2026-004 issued to Meridian Commercial Bank (demo).' },
      { at: at(2026, 10, 16, 10, 15), actorName: 'Grace Mbeki', actorRoleLabel: 'Institution (Meridian portal)', action: 'Response recorded', detail: 'Position: Accepted (demo).' },
      { at: isoDateTime(-5, 9, 30), actorName: 'Zainab Lawal', actorRoleLabel: 'Legal/Enforcement Officer', action: 'Sanction proposed', detail: 'SAN-2026-002 monetary penalty drafted — proposal only, not authorised (demo).' },
    ],
  },
  'ENF-2026-002': {
    measureType: 'Licence Suspension',
    severity: 'Critical',
    stage: 'Monitoring',
    responseDeadline: iso(2026, 10, 3),
    findingRefs: ['FND-2026-030', 'FND-2026-031', 'FND-2026-033'],
    examinationRef: 'EXM-2026-012',
    alertRefs: ['EWA-2026-008'],
    directiveRefs: [],
    sanctionRefs: ['SAN-2026-001'],
    capRefs: ['CAP-2026-007'],
    basis: [
      {
        citation: 'MBA/PRU/2024 §3.1',
        description:
          'Minimum 10% CAR (demo threshold) maintained at all times; Vanguard reported 6.4% in SUB-2026-0143 with three consecutive monthly breaches (demo basis).',
      },
      {
        citation: 'MBA/PRU/2024 §7.1',
        description:
          'Connected-party facilities above the demo 20% capital-base limit without documented board approval and recusal (FND-2026-031, LNG-2026-011 sample).',
      },
      {
        citation: 'MBA/PRU/2024 §9.1',
        description:
          'LCR fell to 88% during the deposit outflow; containment managed inside the restructuring perimeter with monthly MPR-04 reporting (demo basis).',
      },
    ],
    proposedMeasure: {
      measureType: 'Licence Suspension',
      severity: 'Critical',
      proposedAction:
        'Suspend the banking licence pending a two-tranche recapitalisation, board restructuring with two independent additions and monthly supervisory reporting — executed as the capital restoration plan CAP-2026-007 with sanction SAN-2026-001.',
      evidenceRefs: ['EV-2026-109'],
      systemRecommendation:
        'Demo early-warning EWA-2026-008 (sustained CAR breach) and the rejected MPR-09 submission fed this case. The alert was an input to supervisory judgement, never the decision itself (Spec §12.2).',
    },
    reviews: [
      {
        at: at(2026, 9, 5, 10, 0),
        actorName: 'Zainab Lawal',
        actorRoleLabel: 'Legal/Enforcement Officer',
        stage: 'Legal Review',
        decision: 'Submitted',
        comment: 'Case opened from EXM-2026-012 conclusions and EWA-2026-008; licence suspension proposed under MBA/PRU/2024 §3.1 (demo).',
      },
      {
        at: at(2026, 9, 8, 14, 0),
        actorName: 'Zainab Lawal',
        actorRoleLabel: 'Legal/Enforcement Officer',
        stage: 'Legal Review',
        decision: 'Cleared',
        comment: 'Legal basis confirmed; suspension instrument drafted (demo).',
      },
      {
        at: at(2026, 9, 12, 11, 30),
        actorName: 'Tunde Bakare',
        actorRoleLabel: 'Deputy Director, Banking Supervision',
        stage: 'Policy Review',
        decision: 'Cleared',
        comment: 'Policy review cleared; systemic-impact assessment filed with the case (demo).',
      },
      {
        at: at(2026, 9, 19, 9, 0),
        actorName: 'Amara Osei',
        actorRoleLabel: 'Director of Supervision',
        stage: 'Authorised Approval',
        decision: 'Approved',
        comment: 'Authorised approval for licence suspension and capital restoration order SAN-2026-001 (demo). This approval — not any system recommendation — constitutes the enforcement decision.',
      },
    ],
    responses: [
      {
        at: at(2026, 9, 26, 16, 0),
        respondedByName: 'Kunle Oyelowo (Vanguard — institution portal)',
        respondedByOrg: 'Vanguard Regional Bank',
        position: 'Partially Accepted',
        responseText:
          'Vanguard accepts the capital restoration requirements and disputes the connected-party characterisation of two facilities. Tranche 1 shareholder commitment is signed; board restructuring is in progress (demo response).',
        committedDate: iso(2026, 12, 19),
      },
    ],
    monitoring: [
      {
        at: at(2026, 10, 20, 10, 0),
        byName: 'Fatima Bello',
        note: 'Tranche 1 commitment verified (EV-2026-109); CAR 6.4% → restoration path agreed. Monthly supervisory reporting operating (demo monitoring).',
        assessment: 'On Track',
      },
      {
        at: isoDateTime(-6, 10, 0),
        byName: 'Fatima Bello',
        note: 'October MPR-09 pending; LCR contained at 88% inside the restructuring perimeter. Board restructuring milestone due within 10 days (demo monitoring).',
        assessment: 'Concerns',
      },
    ],
    auditTrail: [
      { at: at(2026, 9, 5, 10, 0), actorName: 'Zainab Lawal', actorRoleLabel: 'Legal/Enforcement Officer', action: 'Case opened', detail: 'Opened from EXM-2026-012 and EWA-2026-008 (demo).' },
      { at: at(2026, 9, 19, 9, 0), actorName: 'Amara Osei', actorRoleLabel: 'Director of Supervision', action: 'Measure approved', detail: 'Licence suspension authorised (demo).' },
      { at: at(2026, 9, 19, 12, 0), actorName: 'Zainab Lawal', actorRoleLabel: 'Legal/Enforcement Officer', action: 'Sanction imposed', detail: 'SAN-2026-001 licence suspension imposed; institution notified (demo).' },
      { at: at(2026, 11, 16, 14, 35), actorName: 'Zainab Lawal', actorRoleLabel: 'Legal/Enforcement Officer', action: 'Case progressed', detail: 'Capital restoration plan submitted; legal review of tranche evidence started (demo).' },
    ],
  },
  'ENF-2025-001': {
    measureType: 'Formal Warning',
    severity: 'Medium',
    stage: 'Closed',
    responseDeadline: iso(2025, 7, 10),
    closedDate: iso(2025, 11, 20),
    findingRefs: [],
    examinationRef: undefined,
    alertRefs: [],
    directiveRefs: [],
    sanctionRefs: [],
    capRefs: [],
    basis: [
      {
        citation: 'MBA/PRU/2024 §5.2',
        description:
          'Micro-loan facilities must be classified and provisioned to the demo prudential matrix; the 2025 targeted examination found under-provisioning across the portfolio (demo basis).',
      },
    ],
    proposedMeasure: {
      measureType: 'Formal Warning',
      severity: 'Medium',
      proposedAction:
        'Issue a formal warning with a provisioning catch-up schedule; escalate to a penalty only on repeat within 24 months (demo history).',
      evidenceRefs: [],
    },
    reviews: [
      {
        at: at(2025, 6, 10, 9, 0),
        actorName: 'Lerato Mokoena',
        actorRoleLabel: 'Assistant Director, Specialised Institutions',
        stage: 'Legal Review',
        decision: 'Submitted',
        comment: 'Formal warning proposed after the 2025 targeted examination (demo).',
      },
      {
        at: at(2025, 6, 24, 13, 0),
        actorName: 'Amara Osei',
        actorRoleLabel: 'Director of Supervision',
        stage: 'Authorised Approval',
        decision: 'Approved',
        comment: 'Formal warning authorised and issued (demo).',
      },
    ],
    responses: [
      {
        at: at(2025, 7, 4, 10, 0),
        respondedByName: 'Ngozi Emenike (Delta — institution portal)',
        respondedByOrg: 'Delta Microfinance Bank',
        position: 'Accepted',
        responseText: 'Delta accepted the warning and completed the provisioning catch-up schedule ahead of the deadline (demo response).',
        committedDate: iso(2025, 9, 30),
      },
    ],
    monitoring: [
      {
        at: at(2025, 10, 15, 11, 0),
        byName: 'Lerato Mokoena',
        note: 'Provisioning coverage restored to the demo minimum for three consecutive quarters; closure recommended (demo monitoring).',
        assessment: 'On Track',
      },
    ],
    auditTrail: [
      { at: at(2025, 6, 10, 9, 0), actorName: 'Lerato Mokoena', actorRoleLabel: 'Assistant Director, Specialised Institutions', action: 'Case opened', detail: '2025 targeted examination follow-up (demo).' },
      { at: at(2025, 6, 24, 13, 0), actorName: 'Amara Osei', actorRoleLabel: 'Director of Supervision', action: 'Measure approved', detail: 'Formal warning authorised (demo).' },
      { at: at(2025, 11, 20, 15, 0), actorName: 'Amara Osei', actorRoleLabel: 'Director of Supervision', action: 'Case closed', detail: 'Closure approved after validated remediation (demo).' },
    ],
    closure: {
      at: at(2025, 11, 20, 15, 0),
      decidedByName: 'Amara Osei',
      decidedByRoleLabel: 'Director of Supervision',
      decision: 'Closed',
      rationale: 'Provisioning catch-up completed and sustained for three quarters; formal warning served its supervisory purpose (demo closure).',
    },
  },
}

/** Merge a base case summary with its detail seed (remediation-fixture pattern). */
export const buildEnforcementDetail = (
  index: number,
  base: EnforcementCase,
): EnforcementCaseDetail => {
  const seed = CASE_SEEDS[base.reference]
  if (!seed) throw new Error(`demo enforcement seed missing: ${base.reference}`)
  return {
    ...base,
    measureType: seed.measureType,
    severity: seed.severity,
    stage: seed.stage,
    responseDeadline: seed.responseDeadline,
    closedDate: seed.closedDate,
    findingRefs: [...seed.findingRefs],
    findingIds: seed.findingRefs.map((r) => findingIdByRef(r)).filter((x): x is string => Boolean(x)),
    examinationRef: seed.examinationRef,
    alertRefs: [...seed.alertRefs],
    directiveRefs: [...seed.directiveRefs],
    sanctionRefs: [...seed.sanctionRefs],
    capRefs: [...seed.capRefs],
    basis: seed.basis.map((b, i) => ({ ...b, id: demoUuid(101, index * 10 + i) })),
    proposedMeasure: { ...seed.proposedMeasure, evidenceRefs: [...seed.proposedMeasure.evidenceRefs] },
    reviews: seed.reviews.map((r, i) => ({ ...r, id: demoUuid(102, index * 10 + i) })),
    responses: seed.responses.map((r, i) => ({ ...r, id: demoUuid(103, index * 10 + i) })),
    monitoring: seed.monitoring.map((m, i) => ({ ...m, id: demoUuid(104, index * 10 + i) })),
    auditTrail: seed.auditTrail.map((a, i) => ({ ...a, id: demoUuid(105, index * 20 + i) })),
    closure: seed.closure ? { ...seed.closure } : undefined,
  }
}

export const ENFORCEMENT_CASE_REFS_WITH_DETAIL = Object.keys(CASE_SEEDS)

// ---------------------------------------------------------------------------
// Supervisory directives (Spec §12.3)
// ---------------------------------------------------------------------------

export const DIRECTIVES: SupervisoryDirective[] = [
  {
    id: demoUuid(106, 1),
    reference: 'DIR-2026-002',
    institutionId: INST_IDS.northstar,
    title: 'Liquidity buffer restoration — Northstar Merchant Bank',
    type: 'Liquidity Buffer',
    status: 'Acknowledged',
    caseRef: undefined,
    findingRefs: [],
    capRefs: [],
    citations: ['MBA/PRU/2024 §9.1'],
    issuerName: 'Tunde Bakare',
    issuedDate: iso(2026, 9, 30),
    responseDeadline: iso(2026, 11, 14),
    directiveText:
      'Northstar Merchant Bank must restore its Liquidity Coverage Ratio to at least 110% (demo watch level) by 14 November 2026, report progress monthly via MPR-04 and avoid new wholesale funding concentrations above the demo limit. Issued under MBA/PRU/2024 §9.1 after two consecutive amber LCR readings (watchlist entry; related surveillance examination EXM-2026-024). All content is fictional demo data — no real directive is issued.',
    requiredActions: [
      { id: demoUuid(107, 1), label: 'Wholesale funding concentration plan submitted', deadline: iso(2026, 10, 24), done: true },
      { id: demoUuid(107, 2), label: 'Monthly MPR-04 progress reporting in operation', deadline: iso(2026, 10, 31), done: true },
      { id: demoUuid(107, 3), label: 'LCR restored to at least 110% (demo watch level)', deadline: iso(2026, 11, 14), done: false },
    ],
    responses: [
      {
        id: demoUuid(108, 1),
        at: at(2026, 10, 12, 9, 0),
        respondedByName: 'Ibrahim Sani (Northstar — institution portal)',
        respondedByOrg: 'Northstar Merchant Bank',
        position: 'Accepted',
        responseText:
          'Northstar acknowledges receipt of the directive and confirms the buffer restoration milestones set out in the annex; progress will be reported monthly via MPR-04 (demo response, mirrors the filed acknowledgement of 12 Oct 2026).',
        committedDate: iso(2026, 11, 14),
      },
    ],
    extensions: [],
    monitoring: [
      {
        id: demoUuid(109, 1),
        at: isoDateTime(-8, 10, 30),
        byName: 'Fatima Bello',
        note: 'October MPR-04 (SUB-2026-0144) shows LCR 104.2% with warnings — improving trend, still below the 110% watch level. Restoration plan on track for the 14 Nov deadline (demo monitoring).',
        assessment: 'On Track',
      },
    ],
    auditTrail: [
      { id: demoUuid(110, 1), at: at(2026, 9, 28, 10, 0), actorName: 'Fatima Bello', actorRoleLabel: 'Prudential Analyst', action: 'Directive drafted', detail: 'Drafted from the amber LCR surveillance trend (demo).' },
      { id: demoUuid(110, 2), at: at(2026, 9, 30, 9, 0), actorName: 'Tunde Bakare', actorRoleLabel: 'Deputy Director, Banking Supervision', action: 'Directive issued', detail: 'Issued to Northstar Merchant Bank (demo).' },
      { id: demoUuid(110, 3), at: at(2026, 10, 12, 9, 0), actorName: 'Ibrahim Sani', actorRoleLabel: 'Institution (Northstar portal)', action: 'Acknowledged', detail: 'Formal acknowledgement filed (demo).' },
    ],
  },
  {
    id: demoUuid(106, 2),
    reference: 'DIR-2026-004',
    institutionId: INST_IDS.meridian,
    title: 'Corrective directive: AML remediation — Meridian Commercial Bank',
    type: 'Corrective',
    status: 'Issued',
    caseRef: 'ENF-2026-001',
    findingRefs: ['FND-2026-101'],
    capRefs: ['CAP-2026-003'],
    citations: ['MBA/AML/2023 §6.3', 'MBA/AML/2023 §4.1'],
    issuerName: 'Zainab Lawal',
    issuedDate: iso(2026, 10, 12),
    responseDeadline: iso(2026, 11, 2),
    directiveText:
      'Meridian Commercial Bank is directed to: (1) deploy re-tuned transaction-monitoring rules covering the structured-deposit typology; (2) reinstate the AML tuning committee with minuted quarterly meetings; (3) back-test the Jan–Sep 2026 sample period for missed STRs; and (4) submit a closure evidence pack — all tracked under corrective action plan CAP-2026-003 by 2 November 2026. Issued under enforcement case ENF-2026-001 following authorised approval. Failure to comply may result in monetary penalty (SAN-2026-002, demo proposal only). All content is fictional demo data.',
    requiredActions: [
      { id: demoUuid(107, 11), label: 'Re-tuned transaction-monitoring rules deployed', deadline: iso(2026, 10, 25), done: true },
      { id: demoUuid(107, 12), label: 'AML tuning committee reinstated with minuted meeting', deadline: iso(2026, 11, 2), done: false },
      { id: demoUuid(107, 13), label: 'Back-test report for missed STRs delivered', deadline: iso(2026, 11, 2), done: false },
      { id: demoUuid(107, 14), label: 'Closure evidence pack submitted', deadline: iso(2026, 11, 9), done: false },
    ],
    responses: [
      {
        id: demoUuid(108, 2),
        at: at(2026, 10, 16, 10, 15),
        respondedByName: 'Grace Mbeki (Meridian — institution portal)',
        respondedByOrg: 'Meridian Commercial Bank',
        position: 'Accepted',
        responseText:
          'Meridian accepts the directive. Rules are deployed; committee reinstatement is delayed by the board calendar and the back-test population is larger than estimated — an extension request has been submitted (demo response).',
        committedDate: iso(2026, 11, 2),
      },
    ],
    extensions: [
      {
        id: demoUuid(111, 1),
        requestedAt: at(2026, 11, 6, 9, 0),
        requestedByName: 'Grace Mbeki (Meridian — institution portal)',
        newDeadline: isoDay(21),
        reason: 'Board calendar delays for committee reinstatement; back-test population larger than estimated (demo reason — mirrors the CAP-2026-003 extension request).',
        status: 'Pending',
      },
    ],
    monitoring: [
      {
        id: demoUuid(109, 2),
        at: isoDateTime(-3, 11, 0),
        byName: 'Hauwa Sadiq',
        note: 'Response deadline passed with two required actions open; extension request pending decision. Overdue actions remain escalated under ENF-2026-001 (demo monitoring).',
        assessment: 'Breach',
      },
    ],
    auditTrail: [
      { id: demoUuid(110, 11), at: at(2026, 10, 12, 9, 30), actorName: 'Zainab Lawal', actorRoleLabel: 'Legal/Enforcement Officer', action: 'Directive drafted', detail: 'Drafted under ENF-2026-001 after the CAP-2026-003 enforcement referral (demo).' },
      { id: demoUuid(110, 12), at: at(2026, 10, 14, 15, 30), actorName: 'Amara Osei', actorRoleLabel: 'Director of Supervision', action: 'Issue authorised', detail: 'Authorised approval recorded on ENF-2026-001 (demo).' },
      { id: demoUuid(110, 13), at: at(2026, 10, 14, 16, 0), actorName: 'Zainab Lawal', actorRoleLabel: 'Legal/Enforcement Officer', action: 'Directive issued', detail: 'Issued to Meridian Commercial Bank; 21-day deadline (demo).' },
      { id: demoUuid(110, 14), at: at(2026, 11, 6, 9, 0), actorName: 'Grace Mbeki', actorRoleLabel: 'Institution (Meridian portal)', action: 'Extension requested', detail: 'New deadline requested for the outstanding actions (demo).' },
    ],
  },
]

// ---------------------------------------------------------------------------
// Sanctions & penalties (Spec §12.3)
// ---------------------------------------------------------------------------

export const SANCTIONS: SanctionPenalty[] = [
  {
    id: demoUuid(112, 1),
    reference: 'SAN-2026-001',
    institutionId: INST_IDS.vanguard,
    caseRef: 'ENF-2026-002',
    type: 'Licence Suspension',
    status: 'Imposed',
    severity: 'Critical',
    proposedDate: iso(2026, 9, 5),
    imposedDate: iso(2026, 9, 19),
    deadline: iso(2026, 12, 19),
    decidedByName: 'Amara Osei',
    officerName: 'Zainab Lawal',
    summary:
      'Banking licence suspended pending capital restoration and governance restructuring under ENF-2026-002; two-tranche recapitalisation and board changes tracked in CAP-2026-007, with monthly reporting to the Director. Reconsideration review scheduled by 19 Dec 2026. Demo sanction — fictional, nothing real is enforced.',
    citations: ['MBA/PRU/2024 §3.1', 'MBA/PRU/2024 §7.1'],
    reviews: [
      {
        id: demoUuid(113, 1),
        at: at(2026, 9, 5, 10, 0),
        actorName: 'Zainab Lawal',
        actorRoleLabel: 'Legal/Enforcement Officer',
        stage: 'Legal Review',
        decision: 'Submitted',
        comment: 'Licence suspension proposed under ENF-2026-002 (demo).',
      },
      {
        id: demoUuid(113, 2),
        at: at(2026, 9, 8, 14, 0),
        actorName: 'Zainab Lawal',
        actorRoleLabel: 'Legal/Enforcement Officer',
        stage: 'Legal Review',
        decision: 'Cleared',
        comment: 'Legal basis confirmed against MBA/PRU/2024 §3.1/§7.1 (demo).',
      },
      {
        id: demoUuid(113, 3),
        at: at(2026, 9, 19, 9, 0),
        actorName: 'Amara Osei',
        actorRoleLabel: 'Director of Supervision',
        stage: 'Authorised Approval',
        decision: 'Approved',
        comment: 'Authorised approval recorded; this approval — not any system recommendation — constitutes the enforcement decision (demo).',
      },
    ],
    auditTrail: [
      { id: demoUuid(114, 1), at: at(2026, 9, 5, 10, 0), actorName: 'Zainab Lawal', actorRoleLabel: 'Legal/Enforcement Officer', action: 'Sanction proposed', detail: 'Licence suspension drafted under ENF-2026-002 (demo).' },
      { id: demoUuid(114, 2), at: at(2026, 9, 19, 9, 0), actorName: 'Amara Osei', actorRoleLabel: 'Director of Supervision', action: 'Sanction approved', detail: 'Authorised approval (demo).' },
      { id: demoUuid(114, 3), at: at(2026, 9, 19, 12, 0), actorName: 'Zainab Lawal', actorRoleLabel: 'Legal/Enforcement Officer', action: 'Sanction imposed', detail: 'Institution notified; correspondence file ENF-2026-002 updated (demo).' },
    ],
  },
  {
    id: demoUuid(112, 2),
    reference: 'SAN-2026-002',
    institutionId: INST_IDS.meridian,
    caseRef: 'ENF-2026-001',
    type: 'Monetary Penalty',
    status: 'Proposed',
    severity: 'High',
    amountMM: '250.0',
    proposedDate: isoDay(-5),
    officerName: 'Zainab Lawal',
    summary:
      'PROPOSED monetary penalty of MRD 250.0 million (demo figure, illustrative only) for the AML control failures under ENF-2026-001, following the missed DIR-2026-004 deadline. Awaiting legal review and authorised approval — a proposal is never an authorised enforcement decision (Spec §12.2).',
    citations: ['MBA/AML/2023 §6.3'],
    reviews: [
      {
        id: demoUuid(113, 11),
        at: isoDateTime(-5, 9, 30),
        actorName: 'Zainab Lawal',
        actorRoleLabel: 'Legal/Enforcement Officer',
        stage: 'Legal Review',
        decision: 'Submitted',
        comment: 'Penalty proposal submitted for legal review; amount per the demo penalty schedule (demo).',
      },
    ],
    auditTrail: [
      { id: demoUuid(114, 11), at: isoDateTime(-5, 9, 30), actorName: 'Zainab Lawal', actorRoleLabel: 'Legal/Enforcement Officer', action: 'Sanction proposed', detail: 'Monetary penalty drafted under ENF-2026-001 — proposal only (demo).' },
    ],
  },
]

// ---------------------------------------------------------------------------
// Story anchors (Spec §17.5 — spread into STORY via storyRefs.ts)
// ---------------------------------------------------------------------------

const DIRECTIVE_ID_BY_REF: Record<string, string> = Object.fromEntries(
  DIRECTIVES.map((d) => [d.reference, d.id]),
)
const SANCTION_ID_BY_REF: Record<string, string> = Object.fromEntries(
  SANCTIONS.map((s) => [s.reference, s.id]),
)
const CASE_ID_BY_REF: Record<string, string> = Object.fromEntries(
  ENFORCEMENT_CASES.map((c) => [c.reference, c.id]),
)

/** Named Phase-5A enforcement story anchors (Journey C chain). */
export const ENFORCEMENT_STORY = {
  /** Meridian AML case — the Phase-5 acceptance chain head (FND-2026-101 → ENF → DIR → CAP → closure). */
  meridianAmlCaseId: CASE_ID_BY_REF['ENF-2026-001'],
  /** Vanguard capital case — licence suspension showcase (§12.2). */
  vanguardCapitalCaseId: CASE_ID_BY_REF['ENF-2026-002'],
  /** Delta closed historic case — completed lifecycle demo. */
  deltaHistoricCaseId: CASE_ID_BY_REF['ENF-2025-001'],
  /** Corrective directive under ENF-2026-001 (acceptance chain). */
  meridianAmlDirectiveId: DIRECTIVE_ID_BY_REF['DIR-2026-004'],
  /** Northstar liquidity buffer directive (acknowledged Oct 2026). */
  northstarLiquidityDirectiveId: DIRECTIVE_ID_BY_REF['DIR-2026-002'],
  /** Vanguard imposed licence suspension. */
  vanguardLicenceSanctionId: SANCTION_ID_BY_REF['SAN-2026-001'],
  /** Meridian penalty proposal (demo proposal, awaiting approval). */
  meridianPenaltyProposalId: SANCTION_ID_BY_REF['SAN-2026-002'],
} as const

export { CASE_ID_BY_REF as ENFORCEMENT_CASE_ID_BY_REF }
export { DIRECTIVE_ID_BY_REF }
export { SANCTION_ID_BY_REF }
