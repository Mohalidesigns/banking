import { beforeEach, describe, expect, it } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider, useLocation } from 'react-router'
import type { ComponentType } from 'react'
import { ToastHost } from '@/components/feedback/ToastHost'
import { PortalDashboardPage } from '@/features/portal/PortalDashboardPage'
import { PortalReturnsPage } from '@/features/portal/PortalReturnsPage'
import { PortalMessagesPage } from '@/features/portal/PortalMessagesPage'
import { PortalDocumentsPage } from '@/features/portal/PortalDocumentsPage'
import { PortalUsersPage } from '@/features/portal/PortalUsersPage'
import { PortalProfilePage } from '@/features/portal/PortalProfilePage'
import { DEMO_USERS } from '@/mocks/fixtures/identity.fixture'
import { resetAllDemoData } from '@/mocks/repositories/demoDataReset'
import { useSessionStore } from '@/store/sessionStore'
import type { DemoUser } from '@/types/auth'

/**
 * Phase 6B Institution Portal page-flow tests (Spec §11.4, §15, §17.4, §19).
 * Covers the institution-facing dashboard, simulated return submission,
 * viewer read-only refusals, Restricted-document withholding, profile no-leak
 * notice, and regulator refusal on portal screens.
 */

const INST_ADMIN = DEMO_USERS.find((u) => u.role === 'institution-administrator')!
const INST_VIEWER = DEMO_USERS.find((u) => u.role === 'institution-viewer')!
const REGULATOR = DEMO_USERS.find((u) => u.role === 'examiner')!

function RouteEcho() {
  const location = useLocation()
  return (
    <div data-testid="route-echo">
      {location.pathname}
      {location.search}
    </div>
  )
}

function renderPortal(
  currentUser: DemoUser | null,
  initialEntry: string,
  routes: Array<{ path: string; Component: ComponentType }>,
) {
  useSessionStore.setState({ currentUser, jurisdictions: [], jurisdiction: null })
  const router = createMemoryRouter(
    [...routes, { path: '*', Component: RouteEcho }],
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
  resetAllDemoData()
})

describe('Institution Portal (Phase 6B, Spec §15)', () => {
  it('renders the Meridian dashboard KPI cards and story-anchored panels for Institution Administrator', async () => {
    const view = renderPortal(INST_ADMIN, '/portal/dashboard', [
      { path: '/portal/dashboard', Component: PortalDashboardPage },
    ])
    expect(await screen.findByText(/Meridian Commercial Bank/i)).toBeInTheDocument()
    expect(await screen.findByText('Returns due')).toBeInTheDocument()
    expect(screen.getByText('Requests outstanding')).toBeInTheDocument()
    expect(screen.getByText('Remediation due')).toBeInTheDocument()
    expect(screen.getByText('New communications')).toBeInTheDocument()
    expect(screen.getAllByText(/COR-2026-012/).length).toBeGreaterThan(0)
    expect(screen.getAllByText(/CAP-2026-003/).length).toBeGreaterThan(0)
    view.unmount()
  })

  it('allows Institution Administrator to submit an overdue return with demo labelling', async () => {
    const u = userEvent.setup()
    const view = renderPortal(INST_ADMIN, '/portal/returns', [
      { path: '/portal/returns', Component: PortalReturnsPage },
    ])
    expect(await screen.findByText('SUB-2026-0141')).toBeInTheDocument()

    await u.click(screen.getByRole('button', { name: /Prepare & submit/i }))
    const certCheckbox = await screen.findByRole('checkbox', { name: /I certify this return/i })
    await u.click(certCheckbox)
    await u.click(screen.getByRole('button', { name: /Submit for certification/i }))

    await waitFor(
      () => {
        expect(screen.getAllByText(/Submitted \(demo\)/i).length).toBeGreaterThan(0)
      },
      { timeout: 4000 },
    )
    view.unmount()
  })

  it('enforces read-only permission notes for Institution Viewer across returns, messages, and users', async () => {
    const view1 = renderPortal(INST_VIEWER, '/portal/returns', [
      { path: '/portal/returns', Component: PortalReturnsPage },
    ])
    expect(await screen.findByText(/Permission required \(demo\)/i)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Prepare & submit/i })).not.toBeInTheDocument()
    view1.unmount()

    const view2 = renderPortal(INST_VIEWER, '/portal/messages', [
      { path: '/portal/messages', Component: PortalMessagesPage },
    ])
    expect(await screen.findByText(/Permission required \(demo\)/i)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /New message/i })).not.toBeInTheDocument()
    view2.unmount()

    const view3 = renderPortal(INST_VIEWER, '/portal/users', [
      { path: '/portal/users', Component: PortalUsersPage },
    ])
    expect(await screen.findByText(/Permission required \(demo\)/i)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Add user/i })).not.toBeInTheDocument()
    view3.unmount()
  })

  it('reports withheld Restricted documents and keeps internal ratings out of the Portal Profile', async () => {
    const view1 = renderPortal(INST_ADMIN, '/portal/documents', [
      { path: '/portal/documents', Component: PortalDocumentsPage },
    ])
    expect(await screen.findByText(/2 Restricted-class documents withheld/i)).toBeInTheDocument()
    view1.unmount()

    const view2 = renderPortal(INST_ADMIN, '/portal/profile', [
      { path: '/portal/profile', Component: PortalProfilePage },
    ])
    expect(await screen.findByText(/deliberately not shown/i)).toBeInTheDocument()
    expect(screen.getByText(/DEMO ROLE — NOT SECURE AUTHENTICATION/i)).toBeInTheDocument()
    view2.unmount()
  })

  it('refuses regulator roles on portal pages without guessing an institution', async () => {
    const view = renderPortal(REGULATOR, '/portal/dashboard', [
      { path: '/portal/dashboard', Component: PortalDashboardPage },
    ])
    expect(await screen.findByText(/Portal session required/i)).toBeInTheDocument()
    view.unmount()
  })
})
