# Atheris Reg — Frontend Prototype

Banking Supervision & Regulatory Intelligence. Complete navigable frontend
prototype for central banks / supervisory authorities, built against:

- `docs/Atheris_Reg_Frontend_UI_Prototype_Specification.md` (behaviour & structure)
- `docs/thirdLine_Design_System.md` (exact visual values)

**Prototype status:** no backend exists. All data is fictional demo data
served through mock services; nothing here has regulatory effect, and no
real authentication or persistence of credentials occurs.

## Startup

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # tsc --noEmit + vite build
npm run lint       # oxlint
npm test           # vitest run (jsdom + React Testing Library)
```

## Demo sign-in

- **Regulator:** `/login` — open "Demo identities" and click any user (e.g.
  `amara.osei@meridia-central.gov`), or type any valid-looking email.
  **Any password works** (e.g. `demo1234`). Routes to `/app/dashboard`.
- **Institution portal:** `/portal/login` — institution code `MCB-001`
  (Meridian Commercial Bank), `NMB-002` (Northstar Merchant Bank) or
  `CPB-004` (Crestline Payment Bank), any email/password. Routes to
  `/portal/dashboard`.
- Forgot/reset password flows at `/forgot-password` and `/reset-password`
  are simulated (demo token `DEMO-RESET`).
- The topbar user menu can **switch between all 17 Spec §19 demo roles** at
  any time — grouped into regulator roles and institution roles (the latter
  switch into the portal layout). Every demo surface carries the persistent
  "DEMO ROLE — NOT SECURE AUTHENTICATION" indicator. Switching roles changes
  the visible sidebar navigation per the role's mock permission profile
  (`src/config/roles.ts`).

Session state (demo user, jurisdiction, sidebar/nav-group state) persists
in `localStorage` under `atheris-reg-prototype-session`. Clear that key to
reset the demo session.

## What is built (Phases 1–6 complete)

- **App shell** — navy sidebar with the full Spec §3.2 nav tree (role-aware,
  with live actionable queue counts), topbar with global search (⌘K),
  jurisdiction selector, notification bell, user menu; auth layouts;
  institution portal shell.
- **Supervisory Command Centre** (`/app/dashboard`) — five KPI cards that
  navigate to filtered lists, risk-distribution donut, portfolio-by-category
  bars, prudential trend lines (Recharts), plan execution progress,
  early-warning queue with detail drawer, high-priority findings, upcoming
  deadlines, activity timeline, watchlist, period selector, CSV export and
  refresh-demo-data actions.
- **My Work** (`/app/my-work`) — the eight work-item types in overdue /
  due-today / upcoming / completed sections with type, priority, due,
  status and institution filters; open, mark in-progress, complete,
  reassign and add-note actions (role-gated, prototype-session state).
- **Institution Registry** (`/app/institutions`) — searchable, filterable
  (category/status/risk/team/region), sortable DataTable; add/edit form
  (7 sections, React Hook Form + Zod: unique institution code, date
  ordering, unsaved-changes confirm); assign team; history drawer; mock
  import; CSV export.
- **Institution Profile** (`/app/institutions/:id` + `/financials`, `/risk`,
  `/examinations` sub-routes) — header with status badges, rating, lead
  supervisor and quick actions; 13 working tabs (overview KPIs, CAMELS-style
  dimensions, financial trend charts, ownership table + hierarchy visual,
  board register with fit-and-proper status, prudential indicators,
  examinations/returns/findings/remediation/enforcement read-only lists,
  documents with confidentiality labels, activity history).
- **Institution Groups / Branch Network / Directors & Key Officers** —
  registers with filters, group structure diagram, demo relationship
  management, branch detail drawer with examination history, fit-and-proper
  person register with appointment/status history.
- **Risk-Based Supervision** (`/app/risk-assessments`,
  `/app/risk-based-supervision`) — assessment register (methodology/version,
  inherent / control-effectiveness / residual), 8-step create wizard with
  evidence and supervisory judgement, detail with 5×5 risk heat map,
  category scores, prior-period comparison, approval trail and recommended
  supervisory intensity; portfolio intensity view.
- **Supervisory Plans** (`/app/supervisory-plans`) — annual/quarterly/
  event-driven register with list and calendar views, 7-step plan wizard,
  plan detail with timeline, coverage, execution controls and approval
  history.
- **Examinations** (`/app/examinations`) — register with table / calendar /
  kanban-by-stage views and seven filters; 6-step create wizard (basic
  info, scope, team, programme from approved library templates only,
  information request, review + submit); detail with 11 tabs; three-panel
  **Fieldwork Workspace** (procedure tree · test form with pass/fail/
  partial/N-A/not-tested results and unsaved-state protection · evidence,
  comments and review panel) with role-gated submit / return-for-rework /
  approve.
- **Examination Library** (`/app/examination-library`) — jurisdiction →
  category → domain → type → programme → procedure hierarchy browser,
  versioned templates with draft/review/approved/retired lifecycle and a
  template editor.
- **Evidence Repository** (`/app/evidence`) — register with confidentiality
  classification and review status, simulated upload with metadata, detail
  drawer with procedure/finding links, version and access history.
- **Findings & Remediation** (`/app/findings`, `/app/remediation`) —
  findings register, five-Cs finding form prefilled from procedure
  exceptions, detail with management response / corrective actions /
  approval trail; remediation register with milestones, evidence,
  extension requests and **regulator-gated closure** (institution roles
  can never close).
- **Regulatory Returns** (`/app/returns`, `/app/submission-monitoring`) —
  dashboard with six filter KPI cards and register / calendar / compliance /
  by-type / exception views (§11.1); template designer with definitions
  list, field-schema add/edit/reorder/remove, demo validation rules and
  draft→review→approved lifecycle (§11.2); submission detail with seven
  tabs, demo validation re-run, reconciliation and role-gated review
  decisions (§11.3). `return-validation` items feed My Work and the live
  nav counts.
- **Off-Site Surveillance** (`/app/surveillance`) — overview dashboard,
  exception table, watchlist, peer comparisons and per-institution
  surveillance detail with analyst reviews and decision history (§6.1).
- **Early Warning Alerts** (`/app/early-warnings`) — register with the §6.4
  columns plus alert detail (trigger explanation, source return deep-link,
  trend, rule version, related assessments, escalation history, linked
  action) and acknowledge / assign / escalate / dismiss / convert-to-
  examination workflow (§6.4). `?reference=EWA-…` deep links resolve to the
  alert detail.
- **Capital Adequacy** (`/app/prudential/capital`) — §8.1 KPI cards
  (regulatory capital, RWA, portfolio CAR, buffer/shortfall), capital
  composition donut, CET1/Tier 1/Tier 2 trend, RWA breakdown, deductions,
  capital stress summary, exception list, and submissions / breaches /
  adjustments tables. Submission detail modal carries formula, definition,
  source-submission deep link, period, rule version, calculation breakdown
  and reviewer status; start-review / accept / reject and breach status
  moves are role-gated. `?institution=` opens the per-institution capital
  detail (composition, trend, CAR calculation, breaches, stress summary).
- **Credit & Asset Quality** (`/app/prudential/credit`) — §8.2 KPI cards and
  the seven tabs (Portfolio Overview, Loan Classification, Impairment &
  Provisioning, Large Exposures, Related-Party Lending, Collateral, Credit
  Examination) with sector/classification/ageing/provision-movement charts,
  top borrowers, restructured loans and the loan sample review workspace
  (examiner conclusions gated by `record-fieldwork`). Story: Meridian's two
  large exposures under watch (EWA-2026-013), Vanguard related-party
  breaches from EXM-2026-012 → FND-2026-033.
- **Liquidity & Treasury** (`/app/prudential/liquidity`) — §8.3 KPI cards
  (HQLA, LCR, NSFR, deposit concentration, FX open position) and the seven
  tabs (Overview, Funding Profile, ALM, Treasury Operations, FX, Stress
  Testing, Exceptions) with liquidity trend, funding maturity ladder,
  liquid-asset composition, deposit-concentration and currency-exposure
  charts, the treasury examination workspace (gated examiner results) and
  the Northstar LCR story links (SUB-2026-0144 → EXC-2026-011 →
  EWA-2026-011 → EXM-2026-024).
- **Stress Testing** (`/app/prudential/stress-testing`) — §8.4 scenario
  library with assumptions, institution selection, demo run calculator,
  baseline-vs-stressed capital/liquidity/credit results, sensitivity grid
  and the submit → approve/reject reviewer workflow. Every calculation is
  labelled illustrative and never presented as an official regulatory
  stress-test result. `?run=RUN-…` deep-links a run.
- **Prudential Indicators** (`/app/prudential/indicators`) — §8.5
  configurable catalogue (nine demo indicators: code, definition, formula,
  unit, applicable types, thresholds, frequency, effective date, source
  return fields, validation rules) plus indicator detail with formula
  breakdown, portfolio history chart against threshold reference lines,
  threshold version history and story-anchored readings (e.g. Northstar
  LCR Q3 2026 = 104.2 → EWA-2026-011). Threshold edits are gated by
  `manage-indicator-thresholds` and bump the demo rule version.
  `?indicator=CODE` deep-links an indicator.
- **Regulatory Frameworks** (`/app/regulatory/frameworks`) — §10.1
  framework library (eight fictional MBA instruments: citation, category,
  jurisdiction, issuing authority, version, publication/effective dates,
  status, source documents) with the six detail tabs (Overview ·
  Requirements · Applicability · Mappings · Documents · Version history).
  Requirement detail carries every §10.1 field (reference, text, legal
  source, effective period, institution categories, supervisory domain,
  evidence expected, mapped examination procedures, related obligations)
  plus live story anchors (e.g. MBA/AML/2023 §6.3 → EXM-2026-014 →
  FND-2026-101 → CAP-2026-003). Simulated framework upload with a **Demo AI
  extraction** pass: extracted drafts are permanently labelled "Demo AI
  response" and stay visually separate from approved regulatory content
  until a gated approve/reject decision. `?framework=CODE&requirement=ID`
  deep-links a requirement. Framework citations match the examination
  library's `regulatoryMapping` references, and every requirement carries a
  `SupervisoryDomain` — the reuse anchors for the §9 specialist domains
  (Phase 4B/4C) and the Phase-4 acceptance (a specialist examination mapped
  to regulatory requirements).
- **Regulatory Obligations** (`/app/regulatory/obligations`) — §10.2
  register with every spec column (applicable institutions, responsible
  department, effective date, reporting frequency, evidence/return
  requirement, compliance status, last/next review with overdue badges)
  plus obligation detail (source framework/requirement deep links,
  per-institution compliance with story anchors — e.g. OBL-2026-004 STR:
  Meridian Non-Compliant via FND-2026-101/CAP-2026-003, DIR-2026-004 as a
  Phase-5 chip), the gated **applicability editor**, per-institution status
  verification, review recording and a full change history.
  `?obligation=REF` deep-links an obligation; overdue reviews surface on
  the Command Centre upcoming-deadlines card.
- **Regulatory Correspondence** (`/app/regulatory/correspondence`) — §10.3
  official register (institution, reference, type, direction, dates,
  subject, related examination/finding/directive refs, authorised sender/
  recipient, status, attachments) with a letter-preview detail, thread
  history and the full **compose → review → approve → send-demo** workflow:
  drafts with a related-record picker and simulated attachments, submit for
  review (notifies the approval tier), request changes, approve (records the
  authoriser) and a confirm-guarded simulated dispatch. The prototype never
  sends real communications — every dispatch is labelled "Sent (demo)" with
  the honesty note in the thread, toast and confirm dialog. Incoming
  threads (e.g. Meridian's CAP-2026-003 progress update) support
  log-response & close. Gating: `manage-correspondence` (examiner tier+,
  legal) vs `approve-correspondence` (approval tier only).
  `?correspondence=REF` and `?institution=ID` deep links resolve.
- **Specialist supervision — shared §9 pattern** (`/app/specialist/*`) —
  the consistent eight-part page pattern (domain dashboard · assessment
  register · assessment detail · checklist & procedures · evidence ·
  findings · report · historical assessments) built once in
  `src/features/specialist/` and parameterized by a `SpecialistDomainSpec`
  config delivered through `SpecialistService`. **All six domains are
  live:** Corporate Governance (§9.1, `/app/specialist/governance`),
  Enterprise Risk Management (§9.2, `/app/specialist/erm`), IT &
  Cybersecurity (§9.3, `/app/specialist/cybersecurity`, with the §9.3
  domain-specific evidence kinds: policy, architecture diagram, access
  review, vulnerability report, incident log, SOC alert, DR test,
  third-party assurance), **AML/CFT/CPF** (§9.4, `/app/specialist/aml`),
  **Operations & Internal Controls** (§9.5, `/app/specialist/operations`)
  and **Consumer Protection** (§9.6, `/app/specialist/consumer-protection`,
  with cross-department referral notes where a complaint theme is owned by
  another supervisory department).
  Checklists mirror the examination library programmes where they exist
  (LIB-GOV-001, LIB-CYB-001, LIB-AML-002 AML-01…06, LIB-OPS-001); consumer
  protection has no library programme and cites the MBA/CPC/2025
  requirements directly. The **Phase-4 acceptance** is demonstrable on two
  domains: CYBA-2026-001 (Crestline, alongside EXM-2026-005,
  FND-2026-066 → CAP-2026-008) renders against MBA/CYB/2025 §3.1/§5.2/§6.1,
  and AMLA-2026-001 (Meridian, alongside EXM-2026-014, FND-2026-101/107 →
  CAP-2026-003, DIR-2026-004 as a labelled Phase-5 chip) renders against
  the MBA/AML/2023 §6.3/§4.1 requirement records — both with two-way deep
  links into the §10.1 frameworks drawer. Governance carries
  GOVA-2026-001/002 (Unity EXM-2026-021 + FND-2026-118, Meridian
  FND-2026-109) and Vanguard's Unsatisfactory 2025 history (FND-2026-037);
  ERM carries the Northstar review aligned to EWA-2026-011 → EXM-2026-024
  and Vanguard's 2025 full assessment (FND-2026-035/030); operations
  carries OPSA-2026-001/002/003 (Crestline FND-2026-062 agent network,
  Northstar FND-2026-091 mandate escalation, Delta FND-2026-051 branch
  cash) plus Vanguard's 2025 history (FND-2026-039); consumer protection
  carries CPA-2026-001 (Crestline, anchored to OBL-2026-007 Partial),
  CPA-2026-002 (Unity market conduct, coordinated with EXM-2026-021) and
  Meridian's Satisfactory 2025 thematic. Workflows:
  create assessment (checklist generated from chosen submodules), start /
  submit for review, record checklist conclusions, request/receive/review
  evidence (simulated), report Draft → In Review → **Issued (demo)** with
  simulated-dispatch honesty, and complete with conclusion + illustrative
  maturity. Gating: `manage-specialist-assessments`,
  `record-specialist-checklist` (also granted to the cyber/AML specialist
  roles), `approve-specialist-report` (approval tier only; institution
  roles refused everything). `?assessment=REF`, `?view=` and
  `?institution=` deep links resolve; the examination library and findings
  register gained `?search=` so requirement↔procedure and finding chips
  land filtered.
- **Enforcement & Supervisory Action (Spec §12)** —
  **Enforcement Register** (`/app/enforcement`, §12.1): full spec
  column/filter set, stat cards, live finding/institution deep links,
  role-gated CSV export and the six-step Open Case wizard (§12.2 steps
  1–7) routing into legal review. **Case detail**
  (`/app/enforcement/:caseId`, §12.2): all eleven spec tabs, role-gated
  review/approval workflow with the authorised-approval **hard rule**
  (directive issuance is refused until the case carries an
  authorised-approval review event; legal officer reviews but never
  approves, approval at assistant-director+, institution roles respond
  only), issue-directive form, institution response, CAP tab over the
  shared remediation records, closure-review checklist and decision,
  audit history. **Supervisory Directives** (`/app/directives`, §12.3):
  deadline & escalation tracker, closure-validation queue, detail drawer
  with required actions, responses, extension request/decision,
  monitoring and audit; `?reference=DIR-…` deep links. **Sanctions &
  Penalties** (`/app/sanctions`, §12.3): propose → legal review →
  authorise → impose → appeal/lift lifecycle with proposal-honesty
  labelling (proposals never presented as authorised decisions), demo
  MRD monetary totals, `?reference=SAN-…` drawer. **Corrective Action
  Plans register** (`/app/corrective-action-plans`, §12.3): a
  supervisory-side view over the EXISTING remediation records (no
  parallel dataset) with enforcement-case backlinks, deadline tracker,
  closure-validation queue reusing role-gated
  `remediationService.decideClosure`, and `?cap=`/`?case=` deep links.
  Story: ENF-2026-001 (Meridian, from FND-2026-101) → DIR-2026-004 →
  CAP-2026-003 → closure review is the **Phase-5 acceptance chain**,
  proven by tests; ENF-2026-002 (Vanguard restructuring, from
  EWA-2026-008) with imposed SAN-2026-001 licence suspension and
  SAN-2026-002 demo monetary-penalty proposal. Every DIR-/ENF- chip
  app-wide (findings, obligations, specialist assessments, profile
  enforcement tab, correspondence) is now a live link; global search has
  an Enforcement group (cases, sanctions, derived directive entries);
  finding detail and the remediation drawer carry Supervisory Action
  (§12) deep-link panels.
- **Supervisory Reports (Spec §13.1)** (`/app/reports`) — the thirteen-type
  report catalogue, report register with stats/filters/`?report=REF` deep
  links, and the full report builder (type → institution/portfolio →
  reporting period → approved sections → data scope → preview → save draft
  / route for review). Report detail carries version, status, author,
  reviewer, approval trail, evidence & source references (live chips into
  the story-world), comments and the export action. Lifecycle: Draft → In
  Review → Approved/Returned → **Generated (demo)** — the export/print run
  is a confirm-guarded SIMULATION with an honesty note, exactly like the
  specialist report workflow. Gating: `manage-reports` (analysts/legal/
  review tier+), `review-reports` (review tier — requests changes but
  NEVER approves), `approve-reports` (approval tier only, §19). Seeds are
  story-anchored: RPT-2026-014 (Meridian AML examination report, In Review,
  sourced from EXM-2026-014 → FND-2026-101/107 → CAP-2026-003 →
  DIR-2026-004 → ENF-2026-001), RPT-2026-011 (Vanguard capital, Approved),
  RPT-2026-002 + RPT-2025-031 (Generated (demo)), RPT-2026-009 (industry
  risk draft on the Q4 2026 thematic cycle).
- **Industry Intelligence (Spec §13.2)** (`/app/intelligence`) — the seven
  spec tabs: Industry Overview (aggregate CAR/NPL/LCR trend lines
  **derived from the same institution snapshots** the profiles use,
  clickable risk donut, top-4 asset concentration, emerging-risk-theme
  cards with live anchor chips), Peer Groups (cards deep-linking Peer
  Benchmarking), Sector Exposure (chart + fictional demo table),
  Interconnectedness (fictional third-party providers with criticality and
  dependent institutions; interbank exposure map with the Vanguard
  contagion rows shaded), Systemic Risk (watchlist SR-2026-001…004 with
  indicator/mitigation drawers), Macroprudential Scenarios (MPS-2026-001…
  003 with simulated-impact tables labelled "never official results") and
  Intelligence Reports (IR register + the gated Journey E step-6 draft
  generator). The **Q4 2026 thematic cycle THC-2026-Q4** (AML transaction
  monitoring & cyber resilience) anchors the report/intelligence content
  and states its fictional/anonymised notice. All cross-institution views
  carry the §13.2 permission-aware note; every figure is labelled
  illustrative demo data.
- **Peer Benchmarking (Spec §13.3)** (`/app/peer-benchmarking`) — peer
  groups by category/size/business model/jurisdiction/systemic importance,
  indicator selection (CAR/NPL/LCR/ROA/ROE/assets), period selection,
  comparison table with median/quartile/min/max rows, institution bars and
  eight-quarter group-median trend lines, distribution cards and a gated
  authorised-comparison CSV export. Statistics are computed from the
  shared snapshots; **confidentiality protection:** groups under three
  members mask institution names and suppress distribution statistics
  with an on-page rule note. `?group=PG-…` deep links resolve.
- **Systemic Risk** (`/app/systemic-risk`) — dedicated sidebar destination
  over the same §13.2 dataset: watchlist register with `?entry=SR-…`
  drawers (likelihood/impact, indicators, mitigation, live story chips
  into ENF-2026-002/SAN-2026-001/DIR-2026-004/THC-2026-Q4) and the
  macroprudential scenario library with `?scenario=MPS-…` drawers
  (Journey E step 5), linked to the §8.4 institution stress runs.
- **AI Supervisory Assistant (Spec §13.4)** (`/app/ai-assistant`) —
  conversation panel with the seven §13.4 capabilities as suggested
  prompts, institution/period/record context selector, source-documents
  panel with simulated-retrieval references that deep-link into the real
  demo records, draft-analysis panel with copy/export, and the
  conversation-history view (title, date, user, linked institution/
  examination). **There is no real AI**: responses are scripted demo text
  and every assistant message permanently carries the "Demo AI response"
  label plus the §13.4/§17.4 disclaimer (never verified legal
  interpretation, never actual institution analysis, session-only).
  Gated by `use-ai-assistant` (regulator roles; institution and read-only
  roles refused with a designed permission note).
- **Coherent demo dataset** — eight fictional institutions (Meridian
  Commercial Bank, Northstar Merchant Bank, Unity Non-Interest Bank,
  Crestline Payment Bank, Aurora Savings & Loans, Delta Microfinance,
  Sentinel Custody & Trust, Vanguard Regional Bank) plus examinations,
  findings, returns, alerts, risk assessments, plans, corrective actions,
  enforcement cases, reports, intelligence artefacts and a work queue
  telling one story (Spec §17.5).
  Journey A (§22) runs end-to-end on linked anchors: EXM-2026-014 →
  FND-2026-101 → CAP-2026-003. **Journey B (§22) is complete end-to-end:**
  SUB-2026-0144 (Northstar MPR-04, LCR 104.2) → validation warnings →
  EXC-2026-011 → EWA-2026-011 → analyst assignment → EXM-2026-024, with
  step 4 (prudential indicators) served by the LCR detail reading anchored
  to the same story; EWA-2026-008 links enforcement case ENF-2026-002 and
  the Vanguard capital breach rows (SUB-2026-0143 rejected, November
  resubmission awaiting review). **Journey C (§22) is complete** (Phase
  5A): FND-2026-101 → ENF-2026-001 → authorised approval → DIR-2026-004 →
  CAP-2026-003 remediation evidence → supervisory closure decision, proven
  by service and page tests. **Journey E (§22) is complete** (Phase 5B):
  industry dashboard → PG-LARGE peer group → benchmark comparison →
  aggregate prudential trends → MPS-2026-001 systemic scenario → draft
  intelligence report generated on THC-2026-Q4 (demo).
- **User Management** (`/app/admin/users`, `/app/admin/users/:userId`,
  Phase 6A) — register over the SAME 17 §19 demo identities (no parallel
  dataset) with the §14.1 columns and six filters; 4-step create/edit
  wizard (personal → access with roles/jurisdiction/team/institution scope
  → security → review with SoD conflict warnings) ending in a provisioning
  panel whose simulated email is permanently labelled **'Sent (demo)'**
  (§17.4); detail workspace with the six §14.2 tabs including a live
  effective-permissions preview, session-only role/scope/team assignment,
  simulated password reset and access review, suspend/reactivate and an
  activity tab fed by the audit trail.
- **Roles & Permissions** (`/app/admin/roles`, `/app/admin/permissions`) —
  the 17 §19 role templates with derived assigned-user/permission counts
  and a detail drawer (permissions, data scope, SoD restrictions, version
  history); module-grouped permission matrix with role selector, search,
  bulk toggles, unsaved-change warning, effective-permission preview,
  conflict warnings (review tier never approves; system-admin SoD) and a
  derived module × role overview — overrides are session-only deviations
  from the live matrix, restored on Reset Demo Data.
- **Teams / Workflows / Jurisdictions / Categories / Settings**
  (`/app/admin/*`) — department register + supervisory-team cards over the
  shared `SUPERVISORY_TEAMS` (portfolios and active-exam counts derived
  from the institutions/examinations fixtures) with session create/edit;
  visual workflow designer over seven prebuilt §14.6 definitions (state
  flow, route preview, transitions with permission/approval-level/
  notification columns, add state/transition, activate toggle — execution
  simulated); three fictional jurisdiction configs with detail/edit
  drawer; configurable institution-category register with live counts;
  twelve-section system settings with the design-system-LOCKED brand
  panel, simulated email templates, feature flags and the §17.4 Reset Demo
  Data action.
- **Audit Trail** (`/app/admin/audit-trail`) — illustrative §14.9 register
  seeded over the story-world (ENF-2026-001, DIR-2026-004, RPT-2026-014,
  CAP-2026-003, SUB-2026-0141/0143, SAN-2026-001, provisioning) and
  appended live by every session admin action ('Simulated' outcome);
  eight columns, six filters + search, `?user=` deep link, detail drawer
  with before/after values, correlation ids and related-record links;
  restricted to `view-audit-trail` (administrator + director).
- **Notifications** (`/app/notifications`) and **Notification Settings**
  (`/app/admin/notification-settings`) — full-page §16 feed over the SAME
  NotificationService/store as the topbar bell (eight-category filter
  chips with unread counts, mark read/unread, mark-all-read,
  open-related-record) plus the admin subscription matrix (per-category
  subscribe/quiet-hours and in-app / email (simulated) / sms (simulated)
  channels — nothing is ever really sent).
- **My Profile** (`/app/profile`) — the signed-in demo identity's own
  §14.11 record read from the same admin dataset: personal/job/team/
  portfolio, roles with effective-permission count and §19 restricted
  areas, mock security & sessions, personal notification and appearance
  preferences (session-only), recent activity.
  **Journey D (§22) is demonstrable end-to-end**: sign in as System
  Administrator → provision a demo examiner (wizard, 'Sent (demo)') →
  assign the Examiner role → assign Team A + institution portfolio →
  preview effective permissions (never approves) → switch to the examiner
  demo role (existing role-switch machinery shows the restricted §19
  navigation/actions) → switch to an institution user (portal layout;
  every §14 screen refuses with a designed permission note).

## Stack

TypeScript (TSX) · Vite 8 · React 19 · react-router 8 (data router) ·
Tailwind CSS v4 (`@tailwindcss/vite`, tokens via `@theme inline`) ·
TanStack Table v8 (pinned 8.21.3) · **React Hook Form 7 + Zod 4 +
@hookform/resolvers 7** (forms, Phase 2A) · **Recharts 3** (charts,
Phase 2A) · Zustand · Lucide React icons · Fontsource variable fonts
(Inter, Roboto Mono — bundled locally, no CDN) · Vitest + React Testing
Library.

## Design tokens

Declared **once** in `src/styles/tokens.css` (CSS variables, `--tld-*`) and
mapped into Tailwind utilities in `src/styles/index.css` (`@theme inline`):
`bg-primary`, `text-ink-secondary`, `border-line`, `bg-tint-green`,
`shadow-card`, `text-heat-critical`, etc. Never hardcode hex values in
components — reference the tokens (chart palette: `src/components/charts/chartTheme.ts`).

## Structure (Spec §18.2)

```
src/
├── app/            router.tsx, handle.ts (route metadata)
├── components/
│   ├── brand/      BrandLogo
│   ├── charts/     chartTheme, RiskDonut, PortfolioCategoryBar, PrudentialTrendChart, RiskHeatMap
│   ├── ui/         Button, Card, StatCard, Badges, Modal, ConfirmDialog,
│   │               Drawer, Tabs, Progress, PageHeader, DropdownMenu, UserAvatar
│   ├── forms/      TextInput, TextArea, Select, Checkbox, Toggle
│   ├── data-display/ DataTable (sorting, pagination, selection, actions)
│   ├── navigation/ Breadcrumbs, GlobalSearchOverlay (⌘K), ModulePlaceholder
│   └── feedback/   ToastHost + toastStore, EmptyState/LoadingSkeleton/ErrorState
├── config/         navigation.ts (Spec §3.2 nav tree), roles.ts (§19 profiles)
├── features/       auth/, dashboard/, institutions/, work/, risk/, plans/,
│                   examinations/, library/, evidence/, findings/,
│                   remediation/, returns/, surveillance/, early-warnings/,
│                   prudential/ (capital, credit, liquidity, stress-testing,
│                   indicators), regulatory/ (frameworks, obligations,
│                   correspondence, RelationChip), specialist/ (shared §9
│                   pattern: domain page, dashboard, register, detail,
│                   panels; all six domain instances — governance, ERM,
│                   cyber, AML, operations, consumer protection),
│                   enforcement/ (register, case detail, directives,
│                   sanctions, CAP register),
│                   intelligence/ (industry intelligence, systemic risk,
│                   peer benchmarking, supervisory reports, AI assistant,
│                   shared §13 panels),
│                   admin/ (user management + detail, user wizard, roles,
│                   permissions matrix, teams, workflow designer,
│                   jurisdictions, institution categories, notification
│                   settings, audit trail, system settings, notifications
│                   centre, my profile, shared §14 panels), errors/
├── hooks/          useMediaQuery (responsive shell)
├── layouts/        RegulatorLayout, AuthLayout, InstitutionPortalLayout
├── mocks/          fixtures/ + repositories/ (never imported by components)
├── services/
│   ├── contracts/  AuthService, NotificationService, SearchService,
│   │               InstitutionService (+Branch/Director), DashboardService,
│   │               WorkQueueService, SupervisionReadService (+QueueCounts),
│   │               ExaminationService, FindingService, EvidenceService,
│   │               LibraryService, PlanService, RiskAssessmentService,
│   │               RemediationService, ReturnsService, SurveillanceService,
│   │               PrudentialService (CapitalAdequacy/CreditQuality/
│   │               LiquidityTreasury/StressTesting/IndicatorCatalogue),
│   │               RegulatoryService (Framework/Obligation/Correspondence),
│   │               SpecialistService (§9 domains),
│   │               EnforcementService (§12 cases/directives/sanctions),
│   │               IntelligenceService (§13 reports/intelligence/
│   │               benchmarking/AI assistant),
│   │               AdminService (§14 users/roles/permissions/teams/
│   │               workflows/jurisdictions/categories/audit/settings/
│   │               notification subscriptions + simulated dispatches)
│   └── mock/       Mock* implementations over the repositories
├── store/          sessionStore, notificationStore, uiStore, navCountStore
├── styles/         tokens.css, index.css
└── types/          auth.ts, common.ts, institution.ts, supervision.ts,
                    examination.ts, finding.ts, returns.ts, surveillance.ts,
                    prudential.ts (§8.1–§8.5), regulatory.ts (§10.1–§10.3),
                    specialist.ts (§9, all six domains),
                    enforcement.ts (§12.1–§12.3),
                    intelligence.ts (§13.1–§13.4),
                    admin.ts (§14 user access management & system
                    administration)
```

**Rule (Spec §18.3):** components import service *interfaces* from
`src/services/contracts`; only mock services touch `src/mocks/repositories`.
A future `Api*Service` (Spring Boot) slots in without redesigning screens.

## Responsive behaviour (Spec §2.6)

- **≥1024px:** full 250px navy sidebar (user-toggleable to 72px rail).
- **768–1023px:** sidebar forced to 72px icon rail with hover tooltips.
- **<768px:** sidebar becomes an overlay drawer (topbar menu trigger,
  Escape/backdrop closes); grids stack; tables scroll horizontally.

## Known boundaries after Phase 5B

- All five prudential screens (Spec §8.1–§8.5), all three regulatory
  administration screens (Spec §10.1–§10.3), **all six specialist
  domains (§9.1–§9.6)**, the **full §12 enforcement chain** (register,
  case detail, directives, sanctions, CAP register) and **all five §13
  intelligence & reporting screens** (supervisory reports, industry
  intelligence, peer benchmarking, systemic risk, AI assistant) are live —
  **Phase 5 is complete**. **Journeys B, C and E (§22) are demonstrable
  end-to-end**, the **Phase-4 acceptance (§21)** is demonstrable on two
  specialist domains (CYBA-2026-001 ↔ MBA/CYB/2025, AMLA-2026-001 ↔
  MBA/AML/2023), and the **Phase-5 acceptance chain FND-2026-101 →
  ENF-2026-001 → DIR-2026-004 → CAP-2026-003 → closure review** is proven
  by service and page tests.
- MBA/OPS/2026 §2.1 is cited by the operations checklist templates (it is
  the LIB-OPS-001 programme mapping) but has **no requirement record in the
  §10.1 demo library** — the assessment detail labels it "Citation not in
  the §10.1 demo library — reference label only" (designed, never a broken
  link). The resolvable operations citations are the AI-drafted
  MBA/PSB/2026 §2.3/§3.1 records. A Phase 5/7 pass could add an
  MBA/OPS/2026 framework if full resolution is wanted.
- Consumer protection has no examination-library programme; its checklist
  templates cite MBA/CPC/2025 §2.1/§3.1/§4.2 and MBA/NIB/2023 §3.2
  directly. Criteria chips for those citations land on the library's
  designed no-results state.
- Specialist maturity scores, submodule coverage scores and dashboard
  trends are demo heuristics, labelled illustrative; report issuance is
  simulated ("Issued (demo)") and evidence receipt is a session-only
  simulation — nothing is stored or sent.
- Enforcement data is demo-seeded and session-mutable: case workflow
  moves, directive responses/extensions, sanction lifecycle steps and
  closure decisions persist only for the browser session and reset via
  the Command Centre "Refresh demo data" action. Sanction proposals and
  system recommendations carry explicit honesty labelling (§17.4) and
  are never rendered as authorised decisions.
- Framework upload, AI extraction, attachment downloads and correspondence
  dispatch are all simulated; AI-extracted requirements are labelled
  "Demo AI response" until approved in-session. No real files are stored
  and no real communications are ever sent.
- **The AI assistant contains NO real AI** (§13.4/§17.4): responses are
  scripted demo text per capability with `{institution}`/`{period}`
  interpolation, retrieval is simulated (source refs resolve to real demo
  records), conversations live only in the prototype session, and every
  assistant message permanently carries the "Demo AI response" label and
  disclaimer. Draft-analysis copy/export carries the same label.
- Report generation/issuance and intelligence-report generation are
  simulated; terminal states read "Generated (demo)"/"Published (demo)"
  with explicit no-real-document notes. Report lifecycle moves, comments
  and generated drafts persist only for the browser session and reset via
  the Command Centre "Refresh demo data" action.
- Industry aggregates and all §13.3 benchmark statistics are derived from
  the shared institution snapshots (asset-weighted aggregates; median/
  quartiles per peer group) and labelled illustrative; sector exposures,
  third-party providers (all names fictional), interbank links, systemic
  severities and macroprudential scenario impacts are seeded demo
  narrative — never official statistics or results. Peer groups under
  three members mask institution names and suppress distribution stats
  (§13.3 confidentiality).
- Indicator readings for NSFR/PC/DC/FXOP/LEV use seeded four-period demo
  histories; only CAR/LCR/NPL derive from the full eight-quarter snapshot
  series.
- **Phase 6A admin data is mocked by design (Spec §14):** user, role,
  permission, team, workflow, jurisdiction, category, settings,
  subscription and audit state is prototype-session only and resets via
  Command Centre → Refresh demo data or System Settings → Reset. The
  admin screens administer the SAME 17 §19 demo identities and the live
  `config/roles.ts` matrix — permission edits are session overrides, never
  a second source of truth. Provisioning emails/dispatches are simulated
  and permanently labelled 'Sent (demo)'; the audit trail is illustrative
  (production audit events must be backend-generated and protected).
  Brand/theme settings are design-system locked (§14.10).
- **Institution Portal** (`/portal/*`, Phase 6B) — all eleven institution-facing
  screens are live over scoped projections of the shared repositories
  (`PortalService` / `MockPortalService`): Dashboard, Regulatory Returns
  (submit with simulated upload & certification `'Submitted (demo)'`),
  Information Requests, Examination Notices, Remediation Tracking (evidence
  uploads reflected regulator-side, closure remains regulator-gated),
  Directives & Correspondence (issued-and-later only), Messages (`'Sent (demo)'`),
  Documents (`Restricted`-class documents withheld with an honest count),
  Organisation Users, and Organisation Profile (internal supervisory ratings/
  risk scores/watchlist status withheld). Institution roles are refused
  regulator-only `/app/*` mutations (`assertRegulator`) with designed
  permission notes.
- Route-level code-splitting (`React Router` `lazy`) is active across all
  regulator and portal feature screens; the main entry bundle is ~346 kB
  (~101 kB gzip) with no `>500 kB` chunk warnings.

See `PROGRESS.md` for the phase-by-phase build log.
