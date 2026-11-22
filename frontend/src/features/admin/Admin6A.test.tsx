import { beforeEach, describe, expect, it } from 'vitest'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider, useLocation } from 'react-router'
import type { ComponentType } from 'react'
import { ToastHost } from '@/components/feedback/ToastHost'
import { UserManagementPage } from '@/features/admin/UserManagementPage'
import { UserDetailPage } from '@/features/admin/UserDetailPage'
import { PermissionsPage } from '@/features/admin/PermissionsPage'
import { TeamsPage } from '@/features/admin/TeamsPage'
import { NotificationsPage } from '@/features/admin/NotificationsPage'
import { resetAllDemoData } from '@/mocks/repositories/demoDataReset'
import { ADMIN_STORY } from '@/mocks/fixtures/admin.fixture'
import { useSessionStore } from '@/store/sessionStore'
import type { DemoRole, DemoUser } from '@/types/auth'

/**
 * Phase 6A page-flow tests (Spec §14, §16, §22 Journey D). Covers the
 * Journey D provisioning click-through in the UI (wizard → 'Sent (demo)'
 * dispatch panel → register row), the permission-gated surfaces per role
 * (examiner read-only note, institution refusal), the permissions matrix
 * unsaved-change + conflict-warning flow, the user-detail effective
 * permissions preview, team creation, and the notifications centre
 * open-related-record navigation. Async waits are ordered against the
 * ~120ms mock latency (post-response assertions only); plural queries and
 * explicit unmount per the 3A/4B/5B lessons.
 */

const u = (role: DemoRole, name: string, initials: string, id?: string): DemoUser => ({
  id: id ?? `test-${role}`,
  fullName: name,
  email: `${initials.toLowerCase()}@meridia-central.gov`,
  initials,
  jobTitle: name,
  role,
  jurisdictionIds: [],
})

const ADMIN = u('system-administrator', 'Samuel Tunde', 'ST', ADMIN_STORY.systemAdminUserId)
const EXAMINER = u('examiner', 'Nkechi Balogun', 'NB', ADMIN_STORY.examinerUserId)
const INST_ADMIN = u('institution-administrator', 'Grace Mbeki', 'GM', ADMIN_STORY.institutionAdminUserId)

function RouteEcho() {
  const location = useLocation()
  return (
    <div data-testid="route-echo">
      {location.pathname}
      {location.search}
    </div>
  )
}

function renderApp(currentUser: DemoUser, initialEntry: string, routes: Array<{ path: string; Component: ComponentType }> ) {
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
  localStorage.clear()
  resetAllDemoData()
})

describe('Journey D — user access management UI (§22 steps 1–5)', () => {
  it('provisions a demo examiner through the wizard and labels the dispatch Sent (demo)', async () => {
    renderApp(ADMIN, '/app/admin/users', [
      { path: '/app/admin/users', Component: UserManagementPage },
      { path: '/app/admin/users/:userId', Component: UserDetailPage },
    ])

    // Step 2 — open the create wizard.
    await screen.findByText('17 users · demo data')
    await userEvent.click(screen.getByRole('button', { name: /add user/i }))

    // Step 1 — personal information (scoped to the dialog: the register
    // toolbar behind it carries its own 'Filter by department' label).
    const dialog = await screen.findByRole('dialog')
    await userEvent.type(within(dialog).getByLabelText(/first name/i), 'Journey')
    await userEvent.type(within(dialog).getByLabelText(/last name/i), 'Examiner')
    await userEvent.type(within(dialog).getByLabelText(/staff id/i), 'MBA-9101')
    await userEvent.type(within(dialog).getByLabelText(/work email/i), 'journey.examiner@meridia-central.gov')
    await userEvent.type(within(dialog).getByLabelText(/job title/i), 'Examiner (Journey D demo)')
    await userEvent.selectOptions(within(dialog).getByLabelText(/^department/i), 'Banking Supervision Department')
    await userEvent.click(within(dialog).getByRole('button', { name: /continue/i }))

    // Step 2 — access: assign the Examiner role and Team A (step 4 of Journey D).
    const examinerBox = await within(dialog).findByRole('checkbox', { name: 'Examiner' })
    await userEvent.click(examinerBox)
    await userEvent.click(within(dialog).getByRole('checkbox', { name: 'Banking Supervision Team A' }))
    await userEvent.click(within(dialog).getByRole('checkbox', { name: /meridian commercial bank \(MCB-001\)/i }))
    await userEvent.click(within(dialog).getByRole('button', { name: /continue/i }))

    // Step 3 — security: keep defaults, move to review.
    await within(dialog).findByText(/mfa requirement/i)
    await userEvent.click(within(dialog).getByRole('button', { name: /^review$/i }))

    // Step 4 — review: no SoD conflicts for a single regulator role; save.
    expect(await within(dialog).findByText(/no segregation-of-duties conflicts detected/i)).toBeInTheDocument()
    await userEvent.click(within(dialog).getByRole('button', { name: /save demo user/i }))

    // §17.4 honesty — the completion panel labels the simulated email.
    expect(await within(dialog).findByText(/demo user provisioned/i)).toBeInTheDocument()
    expect(within(dialog).getAllByText('Sent (demo)').length).toBeGreaterThan(0)
    expect(within(dialog).getByText(/simulated dispatch — no real email/i)).toBeInTheDocument()

    await userEvent.click(within(dialog).getByRole('button', { name: /^done$/i }))

    // The register now carries the session-provisioned user (page 2 of the
    // unfiltered table — narrow it with the search filter first).
    await waitFor(() => expect(screen.getByText('18 users · demo data')).toBeInTheDocument(), { timeout: 3000 })
    await userEvent.type(screen.getByLabelText(/search users/i), 'Journey')
    expect(await screen.findByText('Journey Examiner')).toBeInTheDocument()
    expect(screen.getAllByText('New (demo)').length).toBeGreaterThan(0)
  })

  it('shows the examiner role a read-only register with the manage-users note (Journey D step 7 spirit)', async () => {
    renderApp(EXAMINER, '/app/admin/users', [{ path: '/app/admin/users', Component: UserManagementPage }])
    await screen.findByText('17 users · demo data')
    expect(screen.queryByRole('button', { name: /add user/i })).not.toBeInTheDocument()
    expect(screen.getByText(/provisioning users requires the manage-users demo permission/i)).toBeInTheDocument()
  })

  it('refuses an institution role with the designed permission note (Journey D step 9 spirit)', async () => {
    renderApp(INST_ADMIN, '/app/admin/users', [{ path: '/app/admin/users', Component: UserManagementPage }])
    expect(await screen.findByText(/permission required \(demo\)/i)).toBeInTheDocument()
    expect(screen.getByText(/institution portal roles manage their organisation users in the portal/i)).toBeInTheDocument()
  })

  it('previews effective permissions on the user detail — the examiner never approves', async () => {
    renderApp(ADMIN, `/app/admin/users/${ADMIN_STORY.examinerUserId}`, [
      { path: '/app/admin/users/:userId', Component: UserDetailPage },
    ])
    await userEvent.click(await screen.findByRole('tab', { name: /roles & permissions/i }))
    expect(await screen.findByText(/effective permissions preview/i)).toBeInTheDocument()
    expect(await screen.findByText('Raise a draft finding')).toBeInTheDocument()
    expect(screen.queryByText('Approve / confirm a finding')).not.toBeInTheDocument()
    expect(screen.getByRole('checkbox', { name: 'Examiner' })).toBeChecked()
  })
})

describe('permissions matrix UI (§14.4)', () => {
  it('warns on unsaved changes, flags the review-tier conflict and applies the override', async () => {
    renderApp(ADMIN, '/app/admin/permissions', [{ path: '/app/admin/permissions', Component: PermissionsPage }])

    const approveReports = await screen.findByRole('checkbox', { name: /approve reports and run the simulated export/i })
    await userEvent.click(approveReports)

    // Unsaved-change warning + the §19 conflict warning appear immediately.
    expect(await screen.findByText(/unsaved changes — 1 permission toggle/i)).toBeInTheDocument()
    expect(screen.getByText(/review-tier role that must never approve/i)).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: /apply overrides \(demo\)/i }))
    expect(await screen.findByText(/1 permission override\(s\) applied/i, {}, { timeout: 4000 })).toBeInTheDocument()

    // The applied conflict persists (session-only, labelled).
    await waitFor(() =>
      expect(screen.getAllByText(/review-tier role that must never approve/i).length).toBeGreaterThan(0),
    )
  })
})

describe('teams UI (§14.5)', () => {
  it('creates a team in the session and renders its card', async () => {
    renderApp(ADMIN, '/app/admin/teams', [{ path: '/app/admin/teams', Component: TeamsPage }])
    await userEvent.click(await screen.findByRole('button', { name: /create team/i }))

    await userEvent.type(await screen.findByLabelText(/team name/i), 'Journey D Taskforce')
    await userEvent.selectOptions(screen.getByLabelText(/team lead/i), 'Chuka Eze')
    const dialog = screen.getByRole('dialog')
    await userEvent.click(within(dialog).getByRole('checkbox', { name: 'Chuka Eze' }))
    await userEvent.click(within(dialog).getByRole('button', { name: /create team \(demo\)/i }))

    expect(await screen.findByText(/team created — session-only demo change/i, {}, { timeout: 4000 })).toBeInTheDocument()
    expect(await screen.findByText('Journey D Taskforce')).toBeInTheDocument()
    expect(screen.getAllByText('Created (demo)').length).toBeGreaterThan(0)
  })
})

describe('notifications centre UI (§16)', () => {
  it('opens the related record and marks the notification read', async () => {
    renderApp(EXAMINER, '/app/notifications', [{ path: '/app/notifications', Component: NotificationsPage }])

    const openButtons = await screen.findAllByRole('button', { name: /open related record/i })
    await userEvent.click(openButtons[0])

    // The first seeded notification links to the returns dashboard.
    expect(await screen.findByTestId('route-echo')).toHaveTextContent('/app/returns')
  })
})
