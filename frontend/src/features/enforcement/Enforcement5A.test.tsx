import { beforeEach, describe, expect, it } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider, useLocation } from 'react-router'
import { ToastHost } from '@/components/feedback/ToastHost'
import { EnforcementRegisterPage } from '@/features/enforcement/EnforcementRegisterPage'
import { EnforcementCaseDetailPage } from '@/features/enforcement/EnforcementCaseDetailPage'
import { SupervisoryDirectivesPage } from '@/features/enforcement/SupervisoryDirectivesPage'
import { SanctionsPenaltiesPage } from '@/features/enforcement/SanctionsPenaltiesPage'
import { CorrectiveActionPlansPage } from '@/features/enforcement/CorrectiveActionPlansPage'
import { resetAllDemoData } from '@/mocks/repositories/demoDataReset'
import { ENFORCEMENT_CASE_ID_BY_REF } from '@/mocks/fixtures/storyRefs'
import { useSessionStore } from '@/store/sessionStore'
import type { DemoRole, DemoUser } from '@/types/auth'

/**
 * Phase 5A page-flow tests (Spec §12). Covers the enforcement register
 * (§12.1 columns/filters/gating), the case detail acceptance click-through
 * (§12.2 incl. the §21 closure-review progression), the directive register
 * deep link (§12.3), the sanction proposal-honesty labelling and the CAP
 * register back-links. 3A/4B lessons applied: plural queries for text that
 * renders in both header and body, explicit unmount() between double renders.
 */

const user = (role: DemoRole, name: string, initials: string): DemoUser => ({
  id: `test-${role}`,
  fullName: name,
  email: `${initials.toLowerCase()}@meridia-central.gov`,
  initials,
  jobTitle: name,
  role,
  jurisdictionIds: [],
})

const DEPUTY = user('deputy-director', 'Tunde Bakare', 'TB')
const READONLY = user('read-only-supervisor', 'Rory Read', 'RR')

function RouteEcho() {
  const location = useLocation()
  return (
    <div data-testid="route-echo">
      {location.pathname}
      {location.search}
    </div>
  )
}

function renderApp(currentUser: DemoUser, initialEntry: string) {
  useSessionStore.setState({ currentUser, jurisdictions: [], jurisdiction: null })
  const router = createMemoryRouter(
    [
      { path: '/app/enforcement', Component: EnforcementRegisterPage },
      { path: '/app/enforcement/:caseId', Component: EnforcementCaseDetailPage },
      { path: '/app/directives', Component: SupervisoryDirectivesPage },
      { path: '/app/sanctions', Component: SanctionsPenaltiesPage },
      { path: '/app/corrective-action-plans', Component: CorrectiveActionPlansPage },
      { path: '*', Component: RouteEcho },
    ],
    { initialEntries: [initialEntry] },
  )
  return render(
    <>
      <RouterProvider router={router} />
      <ToastHost />
    </>,
  )
}

beforeEach(() => {
  localStorage.clear()
  resetAllDemoData()
})

describe('Enforcement Register (§12.1)', () => {
  it('renders the demo cases with the spec columns and live cross-links', async () => {
    renderApp(DEPUTY, '/app/enforcement')

    await screen.findAllByText('ENF-2026-001', {}, { timeout: 4000 })
    expect(screen.getAllByText('ENF-2026-002').length).toBeGreaterThan(0)
    expect(screen.getAllByText('ENF-2025-001').length).toBeGreaterThan(0)

    // Spec §12.1 column headers.
    for (const header of ['Case ref', 'Institution', 'Related finding(s)', 'Measure type', 'Severity', 'Responsible officer', 'Date opened', 'Response deadline', 'Current status']) {
      expect(screen.getAllByText(header).length).toBeGreaterThan(0)
    }

    // The Meridian case links its finding chip into the finding record.
    expect(screen.getAllByRole('button', { name: /FND-2026-101/ }).length).toBeGreaterThan(0)
    // Institution cells resolve to trading names.
    expect(screen.getAllByText('Vanguard Regional Bank').length).toBeGreaterThan(0)
  })

  it('filters by severity and keeps the register honest about demo data', async () => {
    const user1 = userEvent.setup()
    renderApp(DEPUTY, '/app/enforcement')
    await screen.findAllByText('ENF-2026-001', {}, { timeout: 4000 })

    await user1.selectOptions(screen.getByLabelText('Filter by severity'), 'Critical')

    expect(screen.getAllByText('ENF-2026-002').length).toBeGreaterThan(0)
    expect(screen.queryByText('ENF-2026-001')).toBeNull()
    expect(screen.getAllByText(/Illustrative demo data/i).length).toBeGreaterThan(0)
  })

  it('hides case creation from read-only roles with a designed permission note', async () => {
    renderApp(READONLY, '/app/enforcement')
    await screen.findAllByText('ENF-2026-001', {}, { timeout: 4000 })

    expect(screen.queryByRole('button', { name: /Open enforcement case/i })).toBeNull()
    expect(screen.getAllByText(/manage-enforcement demo permission/i).length).toBeGreaterThan(0)
  })

  it('navigates to the case detail when a row is clicked', async () => {
    const user1 = userEvent.setup()
    renderApp(DEPUTY, '/app/enforcement')
    const refs = await screen.findAllByText('ENF-2026-002', {}, { timeout: 4000 })
    await user1.click(refs[0])

    // The registered :caseId route renders the detail page (Vanguard showcase).
    await screen.findByRole('tab', { name: /Case Overview/i }, { timeout: 4000 })
    await screen.findAllByText('ENF-2026-002', {}, { timeout: 4000 })
    expect(screen.getAllByText(/Capital breach and insider lending/i).length).toBeGreaterThan(0)
  })

  it('opens the case wizard and validates step 1 before continuing', async () => {
    const user1 = userEvent.setup()
    renderApp(DEPUTY, '/app/enforcement')
    await user1.click(await screen.findByRole('button', { name: /Open enforcement case/i }, { timeout: 4000 }))

    expect(await screen.findByText(/step 1 of 6/i, {}, { timeout: 4000 })).toBeInTheDocument()
    await user1.click(screen.getByRole('button', { name: 'Continue' }))
    expect(screen.getAllByText(/Select the institution under enforcement action/i).length).toBeGreaterThan(0)
  })
})

describe('Enforcement case detail (§12.2) — the Phase-5 acceptance click-through', () => {
  it('renders all eleven spec tabs with the §12.2 hard-rule labelling', async () => {
    renderApp(DEPUTY, `/app/enforcement/${ENFORCEMENT_CASE_ID_BY_REF['ENF-2026-001']}`)

    for (const tab of [
      'Case Overview',
      'Linked Findings',
      'Legal/Regulatory Basis',
      'Proposed Measure',
      'Reviews & Approvals',
      'Directive',
      'Institution Response',
      'Corrective Actions',
      'Monitoring',
      'Closure',
      'Audit History',
    ]) {
      expect(await screen.findByRole('tab', { name: new RegExp(tab.replace(/[()/&]/g, '.'), 'i') }, { timeout: 4000 })).toBeInTheDocument()
    }

    // Overview shows the linked-record chips for the acceptance chain.
    expect(screen.getAllByRole('button', { name: /DIR-2026-004/ }).length).toBeGreaterThan(0)
    expect(screen.getAllByRole('button', { name: /CAP-2026-003/ }).length).toBeGreaterThan(0)
  })

  it('labels the system recommendation as a demo recommendation, never an authorised decision', async () => {
    const user1 = userEvent.setup()
    renderApp(DEPUTY, `/app/enforcement/${ENFORCEMENT_CASE_ID_BY_REF['ENF-2026-001']}`)
    await user1.click(await screen.findByRole('tab', { name: /Proposed Measure/i }, { timeout: 4000 }))

    await screen.findAllByText(/Demo system recommendation — not an authorised decision/i, {}, { timeout: 4000 })
    expect(screen.getAllByText(/Authorised approval recorded/i).length).toBeGreaterThan(0)
  })

  it('progresses FND-2026-101 through directive, remediation links and the closure review (§21 acceptance)', async () => {
    const user1 = userEvent.setup()
    renderApp(DEPUTY, `/app/enforcement/${ENFORCEMENT_CASE_ID_BY_REF['ENF-2026-001']}`)

    // Linked Findings tab → the approved finding behind the chain.
    await user1.click(await screen.findByRole('tab', { name: /Linked Findings/i }, { timeout: 4000 }))
    await screen.findAllByText('FND-2026-101', {}, { timeout: 4000 })

    // Corrective Actions tab → the SAME remediation record with a deep link.
    await user1.click(screen.getByRole('tab', { name: /Corrective Actions/i }))
    await screen.findAllByText('CAP-2026-003', {}, { timeout: 4000 })
    expect(screen.getAllByRole('button', { name: /Open in CAP register/i }).length).toBeGreaterThan(0)

    // Closure tab → request closure review, then the authorised closure.
    await user1.click(screen.getByRole('tab', { name: /^Closure$/i }))
    await user1.click(await screen.findByRole('button', { name: /Request closure review/i }, { timeout: 4000 }))
    await screen.findAllByRole('button', { name: /Approve closure/i }, { timeout: 4000 })

    const approveBtn = screen.getAllByRole('button', { name: /Approve closure/i })[0]
    // PROBE 2: is the button attached to a React fiber?
    const fiberKeys = Object.keys(approveBtn).filter((k) => k.startsWith('__react'))
    if (fiberKeys.length === 0) throw new Error('button has NO react fiber keys; keys=' + Object.keys(approveBtn).join(','))
    expect(approveBtn.isConnected).toBe(true)
    let nativeFired = false
    approveBtn.addEventListener('click', () => { nativeFired = true })
    const fiberPropsKey = Object.keys(approveBtn).find((k) => k.startsWith('__reactProps'))!
    const hasOnClick = typeof (approveBtn as unknown as Record<string, { onClick?: unknown }>)[fiberPropsKey]?.onClick === 'function'
    fireEvent.click(approveBtn)
    // PROBE 3
    const textNow = document.body.textContent?.includes('Approve case closure')
    // eslint-disable-next-line no-console
    console.error(`CLICKED=${nativeFired} HAS_ONCLICK=${hasOnClick} TEXT_SYNC=${textNow}`)
    await new Promise((r) => setTimeout(r, 100))
    // eslint-disable-next-line no-console
    console.error(`TEXT_ASYNC=${document.body.textContent?.includes('Approve case closure')} HTMLPORTALS=${document.body.querySelectorAll(':scope > div').length}`)
    const props = (approveBtn as unknown as Record<string, { onClick: (e: unknown) => void }>)[fiberPropsKey]
    const { act } = await import('@testing-library/react')
    act(() => { props.onClick({ stopPropagation() {}, preventDefault() {}, currentTarget: approveBtn, target: approveBtn }) })
    // eslint-disable-next-line no-console
    console.error(`TEXT_AFTER_MANUAL=${document.body.textContent?.includes('Approve case closure')}`)
    // PROBE 4: is React delegation alive for other buttons? close modal, click a tab.
    act(() => { props.onClick({ stopPropagation() {}, preventDefault() {} }) })
    const auditTab = screen.getByRole('tab', { name: /Audit History/i })
    fireEvent.click(auditTab)
    // eslint-disable-next-line no-console
    console.error(`TAB_SWITCHED=${screen.getByRole('tabpanel').textContent?.includes('Case opened')}`)
    // PROBE
    await waitFor(() => {
      if (!document.body.textContent?.includes('Approve case closure')) {
        const btns = screen.getAllByRole('button').map((b) => `${(b as HTMLButtonElement).textContent?.trim()}=${(b as HTMLButtonElement).disabled}`).join(' | ')
        throw new Error('modal not open. stage-buttons: ' + btns)
      }
    }, { timeout: 3000 })
    const rationale = await screen.findByLabelText(/Rationale/i, {}, { timeout: 4000 })
    await user1.type(rationale, 'Directive complied with; CAP-2026-003 validated and closed (demo).')
    await user1.click(screen.getByRole('button', { name: /Record decision/i }))

    // The closure decision renders and the case status flips to Closed.
    await screen.findAllByText(/Closure approved|Closed/i, {}, { timeout: 5000 })
    expect(screen.getAllByText(/Directive complied with; CAP-2026-003 validated and closed \(demo\)/i).length).toBeGreaterThan(0)
  })
})

describe('Supervisory Directives (§12.3)', () => {
  it('opens the DIR-2026-004 drawer from the ?reference= deep link with the pending extension', async () => {
    renderApp(DEPUTY, '/app/directives?reference=DIR-2026-004')

    // Drawer content: the directive text and the pending extension request.
    await screen.findAllByText(/re-tuned transaction-monitoring rules/i, {}, { timeout: 4000 })
    expect(screen.getAllByText(/Pending/i).length).toBeGreaterThan(0)
    // Authorised approver sees the extension decision buttons.
    expect(screen.getAllByRole('button', { name: /^Approve$/i }).length).toBeGreaterThan(0)
    // The enforcement case chip resolves into the case detail route.
    expect(screen.getAllByRole('button', { name: /ENF-2026-001/ }).length).toBeGreaterThan(0)
  })

  it('lists both seeded directives with deadline tracking in the register', async () => {
    renderApp(DEPUTY, '/app/directives')
    await screen.findAllByText('DIR-2026-002', {}, { timeout: 4000 })
    expect(screen.getAllByText('DIR-2026-004').length).toBeGreaterThan(0)
    expect(screen.getAllByText(/Overdue/i).length).toBeGreaterThan(0)
    expect(screen.getAllByText(/Illustrative demo data/i).length).toBeGreaterThan(0)
  })
})

describe('Sanctions & Penalties (§12.3)', () => {
  it('labels the Meridian penalty as a proposal — never an authorised decision', async () => {
    renderApp(DEPUTY, '/app/sanctions?reference=SAN-2026-002')

    await screen.findAllByText(/Proposal — not an authorised decision/i, {}, { timeout: 4000 })
    expect(screen.getAllByText(/MRD 250\.0 m/i).length).toBeGreaterThan(0)
    // Deputy (approval tier) can clear legal review but the record stays a proposal until authorised.
    expect(screen.getAllByRole('button', { name: /Clear legal review/i }).length).toBeGreaterThan(0)
    expect(screen.getAllByText(/never an authorised enforcement decision/i).length).toBeGreaterThan(0)
  })

  it('shows the imposed Vanguard licence suspension with its authorised decision-maker', async () => {
    renderApp(DEPUTY, '/app/sanctions?reference=SAN-2026-001')

    await screen.findAllByText(/Licence Suspension/i, {}, { timeout: 4000 })
    expect(screen.getAllByText(/Amara Osei/i).length).toBeGreaterThan(0)
    expect(screen.getAllByText(/Imposed/i).length).toBeGreaterThan(0)
    expect(screen.getAllByText(/nothing real is imposed/i).length).toBeGreaterThan(0)
  })
})

describe('Corrective Action Plans register (§12.3)', () => {
  it('opens CAP-2026-003 from the ?cap= deep link with the enforcement back-link', async () => {
    renderApp(DEPUTY, '/app/corrective-action-plans?cap=CAP-2026-003')

    // The drawer shows the agreed plan, the escalation trail and the case link.
    await screen.findAllByText(/Re-tune transaction monitoring rules/i, {}, { timeout: 4000 })
    expect(screen.getAllByText(/Level 2 — enforcement referral/i).length).toBeGreaterThan(0)
    expect(screen.getAllByRole('button', { name: /ENF-2026-001/ }).length).toBeGreaterThan(0)
    expect(screen.getAllByText(/supervisory view/i).length).toBeGreaterThan(0)
  })

  it('links every enforcement-managed CAP row back to its case', async () => {
    renderApp(DEPUTY, '/app/corrective-action-plans')
    await screen.findAllByText('CAP-2026-007', {}, { timeout: 4000 })
    // ENF-2026-002 manages CAP-2026-007 (Vanguard restructuring).
    expect(screen.getAllByRole('button', { name: /ENF-2026-002/ }).length).toBeGreaterThan(0)
    // The register reuses the remediation dataset — no parallel records.
    expect(screen.getAllByText(/Same records as §7.8 remediation/i).length).toBeGreaterThan(0)
  })
})
