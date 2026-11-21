import { beforeEach, describe, expect, it } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider, useLocation } from 'react-router'
import { ToastHost } from '@/components/feedback/ToastHost'
import { IndustryIntelligencePage } from '@/features/intelligence/IndustryIntelligencePage'
import { SystemicRiskPage } from '@/features/intelligence/SystemicRiskPage'
import { PeerBenchmarkingPage } from '@/features/intelligence/PeerBenchmarkingPage'
import { SupervisoryReportsPage } from '@/features/intelligence/SupervisoryReportsPage'
import { AiAssistantPage } from '@/features/intelligence/AiAssistantPage'
import { resetAllDemoData } from '@/mocks/repositories/demoDataReset'
import { INST_IDS } from '@/mocks/fixtures/institutions.fixture'
import { useSessionStore } from '@/store/sessionStore'
import type { DemoRole, DemoUser } from '@/types/auth'

/**
 * Phase 5B page-flow tests (Spec §13, §22 Journey E). Covers the industry
 * intelligence tabs, the Journey E click-through (dashboard → peer group →
 * comparison → systemic scenario → draft intelligence report), the systemic
 * risk page deep links, the scripted AI assistant's honesty labelling and
 * gating, and the §13.1 report register/builder/lifecycle UI.
 * 3A/4B lessons applied: plural queries for header+body duplicates and
 * explicit unmount() between double renders in one test.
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
const PRINCIPAL = user('principal-examiner', 'Daniel Adeyemi', 'DA')
const REVIEWER = user('report-reviewer', 'Rita Reviewer', 'RR')
const READONLY = user('read-only-supervisor', 'Rory Read', 'RO')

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
      { path: '/app/intelligence', Component: IndustryIntelligencePage },
      { path: '/app/systemic-risk', Component: SystemicRiskPage },
      { path: '/app/peer-benchmarking', Component: PeerBenchmarkingPage },
      { path: '/app/reports', Component: SupervisoryReportsPage },
      { path: '/app/ai-assistant', Component: AiAssistantPage },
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

describe('Industry Intelligence (§13.2)', () => {
  it('renders the derived aggregates, emerging themes and the permission-aware note', async () => {
    renderApp(DEPUTY, '/app/intelligence')

    expect(await screen.findByRole('tab', { name: /Industry Overview/i }, { timeout: 4000 })).toBeInTheDocument()
    await screen.findAllByText(/Aggregate CAR/i, {}, { timeout: 4000 })
    expect(screen.getAllByText(/Illustrative demo data/i).length).toBeGreaterThan(0)

    // Emerging theme ERT-2026-01 with its live finding chip.
    expect(screen.getAllByText(/Structured-deposit money-laundering typology/i).length).toBeGreaterThan(0)
    expect(screen.getAllByRole('button', { name: /FND-2026-101/ }).length).toBeGreaterThan(0)

    // §13.2 permission-aware note.
    expect(screen.getAllByText(/Permission-aware/i).length).toBeGreaterThan(0)

    // All seven §13.2 tabs exist.
    for (const tab of ['Peer Groups', 'Sector Exposure', 'Interconnectedness', 'Systemic Risk', 'Macroprudential Scenarios', 'Intelligence Reports']) {
      expect(screen.getByRole('tab', { name: new RegExp(tab, 'i') })).toBeInTheDocument()
    }
  })

  it('walks Journey E steps 2–3: peer group tab → compare → benchmarking with median row', async () => {
    const u = userEvent.setup()
    renderApp(DEPUTY, '/app/intelligence?tab=peer-groups')

    // Step 2 — select the large-institution peer group.
    await screen.findAllByText(/Large institutions/i, {}, { timeout: 4000 })
    const largeCard = screen.getAllByText(/Large institutions/i)[0].closest('.rounded-xl') as HTMLElement
    await u.click(within(largeCard).getByRole('button', { name: /Compare in Peer Benchmarking/i }))

    // Step 3 — the benchmarking page compares the fictional institutions.
    await screen.findAllByText('Meridian Commercial Bank', {}, { timeout: 5000 })
    expect(screen.getAllByText(/Median/i).length).toBeGreaterThan(0)
    expect(screen.getAllByText(/Vanguard Regional Bank/i).length).toBeGreaterThan(0)
  })

  it('opens the systemic entry drawer from the watchlist row with the ENF-2026-002 anchor', async () => {
    const u = userEvent.setup()
    renderApp(DEPUTY, '/app/intelligence?tab=systemic-risk')

    await screen.findAllByText('SR-2026-001', {}, { timeout: 4000 })
    await u.click(screen.getAllByText('SR-2026-001')[0])

    await screen.findAllByText(/Contagion from the Vanguard Regional Bank restructuring/i, {}, { timeout: 4000 })
    expect(screen.getAllByRole('button', { name: /ENF-2026-002/ }).length).toBeGreaterThan(0)
    expect(screen.getAllByRole('button', { name: /SAN-2026-001/ }).length).toBeGreaterThan(0)
    expect(screen.getAllByText(/Early-warning indicators watched/i).length).toBeGreaterThan(0)
  })

  it('shows the fictional provider and interbank views with the SR-2026-001 contagion shading note', async () => {
    const u = userEvent.setup()
    renderApp(DEPUTY, '/app/intelligence')
    await screen.findByRole('tab', { name: /Interconnectedness/i }, { timeout: 4000 })
    await u.click(screen.getByRole('tab', { name: /Interconnectedness/i }))

    await screen.findAllByText(/CoreBank Systems Ltd \(fictional\)/i, {}, { timeout: 4000 })
    expect(screen.getAllByText(/PaySwitch Nexus Ltd \(fictional\)/i).length).toBeGreaterThan(0)
    expect(screen.getAllByText(/Interbank placement/i).length).toBeGreaterThan(0)
    expect(screen.getAllByRole('button', { name: /SR-2026-001 contagion entry/i }).length).toBeGreaterThan(0)
    expect(screen.getAllByText(/fictional demo figures/i).length).toBeGreaterThan(0)
  })

  it('runs Journey E step 6: generate a draft intelligence report on the Q4 2026 thematic cycle', async () => {
    const u = userEvent.setup()
    renderApp(DEPUTY, '/app/intelligence?tab=intelligence-reports')

    // The thematic cycle banner with its fictional/anonymised notice.
    await screen.findAllByText(/THC-2026-Q4/i, {}, { timeout: 4000 })
    expect(screen.getAllByText(/Fictional \/ anonymised demo text/i).length).toBeGreaterThan(0)

    await u.click(screen.getByRole('button', { name: /Generate draft intelligence report/i }))
    await u.type(screen.getByLabelText(/Draft brief title/i), 'Q4 2026 Thematic Intelligence Brief — AML & cyber resilience')
    await u.type(screen.getByLabelText(/Draft brief summary/i), 'Draft over the demo thematic anchors (fictional/anonymised).')
    await u.click(screen.getByRole('button', { name: /Generate draft \(demo\)/i }))

    // The new draft opens in the drawer with the simulated-generation note.
    await screen.findAllByText(/Draft generated \(demo\)/i, {}, { timeout: 5000 })
    expect(screen.getAllByText(/SIMULATED/i).length).toBeGreaterThan(0)
    expect(screen.getAllByText(/Q4 2026 Thematic Intelligence Brief — AML & cyber resilience/i).length).toBeGreaterThan(0)
  })

  it('hides draft generation from read-only roles with a designed permission note', async () => {
    renderApp(READONLY, '/app/intelligence?tab=intelligence-reports')
    await screen.findAllByText(/THC-2026-Q4/i, {}, { timeout: 4000 })
    expect(screen.queryByRole('button', { name: /Generate draft intelligence report/i })).toBeNull()
    expect(screen.getAllByText(/manage-reports demo permission/i).length).toBeGreaterThan(0)
  })
})

describe('Systemic Risk page (§13.2, Journey E step 5)', () => {
  it('opens the MPS-2026-001 scenario drawer from the ?scenario= deep link with honest impact labelling', async () => {
    renderApp(DEPUTY, '/app/systemic-risk?scenario=MPS-2026-001')

    await screen.findAllByText(/Disorderly wind-down of a distressed regional bank/i, {}, { timeout: 4000 })
    expect(screen.getAllByText(/Simulated — never official results/i).length).toBeGreaterThan(0)
    expect(screen.getAllByText(/Interbank exposures to the failing institution written down 60%/i).length).toBeGreaterThan(0)
    expect(screen.getAllByText(/never official macroprudential results/i).length).toBeGreaterThan(0)

    // The watchlist register is rendered on the same page.
    expect(screen.getAllByText('SR-2026-001').length).toBeGreaterThan(0)
  })
})

describe('Peer Benchmarking (§13.3)', () => {
  it('applies the confidentiality suppression for the single-member category group', async () => {
    renderApp(DEPUTY, '/app/peer-benchmarking?group=PG-COMM')

    await screen.findAllByText(/Institution A \(masked\)/i, {}, { timeout: 4000 })
    expect(screen.getAllByText(/Suppressed \(§13.3\)/i).length).toBeGreaterThan(0)
    expect(screen.getAllByText(/fewer than three members/i).length).toBeGreaterThan(0)
    expect(screen.queryByText('Meridian Commercial Bank')).toBeNull()
  })
})

describe('AI Supervisory Assistant (§13.4)', () => {
  it('answers a suggested prompt with the permanent Demo AI response labelling and live source chips', async () => {
    const u = userEvent.setup()
    renderApp(DEPUTY, '/app/ai-assistant')

    const prompt = await screen.findByRole('button', { name: /Explain early warning alert EWA-2026-011/i }, { timeout: 4000 })
    await u.click(prompt)
    await u.click(screen.getByRole('button', { name: /Ask \(demo\)/i }))

    // Wait for the scripted response (only present after the mock latency):
    // the bubble's simulated-retrieval header.
    await screen.findAllByText(/Retrieved references \(simulated\)/i, {}, { timeout: 5000 })
    // The message badge carries the exact permanent label (the header pill reads 'Demo AI response — no real AI').
    expect(screen.getAllByText('Demo AI response').length).toBeGreaterThan(0)
    expect(screen.getAllByText(/NO real AI model/i).length).toBeGreaterThan(0)
    expect(screen.getAllByRole('button', { name: /EWA-2026-011 →/ }).length).toBeGreaterThan(0)
    expect(screen.getAllByText(/104\.2/).length).toBeGreaterThan(0)
  })

  it('shows the seeded history with user, date and linked examination', async () => {
    const u = userEvent.setup()
    renderApp(DEPUTY, '/app/ai-assistant')

    await u.click(await screen.findByRole('button', { name: /Conversation history/i }, { timeout: 4000 }))
    await screen.findAllByText(/Meridian AML examination — committee summary/i, {}, { timeout: 4000 })
    expect(screen.getAllByText('Amara Osei').length).toBeGreaterThan(0)
    expect(screen.getAllByText('EXM-2026-014').length).toBeGreaterThan(0)
    expect(screen.getAllByText(/session-only demo records/i).length).toBeGreaterThan(0)
  })

  it('refuses read-only roles with a designed permission note and disabled composer', async () => {
    renderApp(READONLY, '/app/ai-assistant')

    // The note's text is split by a <span> around the action name — match the
    // surrounding sentence (RTL matches direct text nodes).
    await screen.findAllByText(/demo permission is required to ask/i, {}, { timeout: 4000 })
    expect(screen.getByRole('button', { name: /Ask \(demo\)/i })).toBeDisabled()
  })
})

describe('Supervisory Reports (§13.1)', () => {
  it('renders the register with the seeded story reports and the thirteen-type catalogue', async () => {
    const u = userEvent.setup()
    renderApp(DEPUTY, '/app/reports')

    await screen.findAllByText('RPT-2026-014', {}, { timeout: 4000 })
    expect(screen.getAllByText('RPT-2026-011').length).toBeGreaterThan(0)
    expect(screen.getAllByText(/Generated \(demo\)/i).length).toBeGreaterThan(0)

    await u.click(screen.getByRole('tab', { name: /Report catalogue/i }))
    await screen.findAllByText(/Institution examination report/i, {}, { timeout: 4000 })
    expect(screen.getAllByText(/Supervisory plan execution/i).length).toBeGreaterThan(0)
    expect(screen.getAllByText(/RPT-AML/i).length).toBeGreaterThan(0)
  })

  it('builds a draft through the builder and routes it for review', async () => {
    const u = userEvent.setup()
    renderApp(PRINCIPAL, '/app/reports')

    await u.click(await screen.findByRole('button', { name: /New report \(builder\)/i }, { timeout: 4000 }))
    await u.selectOptions(screen.getByLabelText(/^Report type$/i), 'RPT-AML')
    await u.type(screen.getByLabelText(/Report title/i), 'Meridian AML/CFT thematic follow-up (demo)')
    await u.selectOptions(screen.getByLabelText(/Report institution/i), INST_IDS.meridian)

    // Preview reflects the configuration.
    expect(screen.getAllByText(/RPT-AML · Meridian Commercial Bank/i).length).toBeGreaterThan(0)

    await u.click(screen.getByRole('button', { name: /Save & route for review/i }))
    await screen.findAllByText(/Routed for review \(demo\)|saved and routed for review/i, {}, { timeout: 5000 })

    // The drawer shows the new report In Review.
    await screen.findAllByText(/Meridian AML\/CFT thematic follow-up \(demo\)/i, {}, { timeout: 4000 })
    expect(screen.getAllByText('In Review').length).toBeGreaterThan(0)
  })

  it('gates the lifecycle by tier: reviewer requests changes, approver approves and generates (demo)', async () => {
    const u = userEvent.setup()
    const first = renderApp(REVIEWER, '/app/reports?report=RPT-2026-014')

    // The report reviewer may request changes but never approve (§19).
    await screen.findAllByText(/Meridian AML\/CFT targeted examination report/i, {}, { timeout: 4000 })
    expect(screen.getAllByRole('button', { name: /Request changes/i }).length).toBeGreaterThan(0)
    expect(screen.queryByRole('button', { name: /Approve report/i })).toBeNull()
    first.unmount()

    // The approval tier approves and runs the simulated export.
    renderApp(DEPUTY, '/app/reports?report=RPT-2026-014')
    await screen.findAllByText(/Meridian AML\/CFT targeted examination report/i, {}, { timeout: 4000 })
    await u.click(screen.getAllByRole('button', { name: /Approve report/i })[0])
    await u.click(await screen.findByRole('button', { name: /Approve \(demo\)/i }, { timeout: 4000 }))
    await screen.findAllByText(/Report approved/i, {}, { timeout: 5000 })

    // The Generate action appears only after the reload flips the status to Approved.
    await u.click(await screen.findByRole('button', { name: /Generate & export \(demo\)/i }, { timeout: 5000 }))
    await u.click(await screen.findByRole('button', { name: /^Generate \(demo\)$/i }, { timeout: 4000 }))

    await screen.findAllByText(/Generated \(demo\)/i, {}, { timeout: 5000 })
    // The honesty note renders after the reload flips the report to its terminal state.
    await screen.findAllByText(/no real report file was produced/i, {}, { timeout: 5000 })
  })
})
