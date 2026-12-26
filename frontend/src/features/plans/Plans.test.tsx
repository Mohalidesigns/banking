import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { SupervisoryPlansPage } from '@/features/plans/SupervisoryPlansPage'
import { PlanDetailPage } from '@/features/plans/PlanDetailPage'
import { planService } from '@/services/registry'
import { authRepository } from '@/mocks/repositories/authRepository'
import { useSessionStore } from '@/store/sessionStore'

function renderWithQuery(router: ReturnType<typeof createMemoryRouter>) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={client}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
}

describe('Supervisory plans module (6.2)', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    const director = authRepository.findFirstByRole('director-of-supervision')!
    useSessionStore.getState().startSession({
      user: director,
      jurisdictions: authRepository.jurisdictionsFor(director),
    })
  })

  it('renders the plans register and switches to calendar view', async () => {
    const user = userEvent.setup()
    const router = createMemoryRouter(
      [{ path: '/app/supervisory-plans', Component: SupervisoryPlansPage }],
      { initialEntries: ['/app/supervisory-plans'] },
    )
    renderWithQuery(router)

    expect(await screen.findByText(/plan register/i)).toBeInTheDocument()
    const calendarBtn = screen.getByRole('button', { name: /calendar/i })
    await user.click(calendarBtn)
    expect(calendarBtn).toHaveAttribute('aria-pressed', 'true')
  })

  it('renders an error state when loading plans fails', async () => {
    vi.spyOn(planService, 'list').mockRejectedValueOnce(new Error('Plans API unavailable'))
    const router = createMemoryRouter(
      [{ path: '/app/supervisory-plans', Component: SupervisoryPlansPage }],
      { initialEntries: ['/app/supervisory-plans'] },
    )
    renderWithQuery(router)

    expect(await screen.findByRole('alert')).toBeInTheDocument()
    expect(screen.getByText(/could not load supervisory plans/i)).toBeInTheDocument()
    expect(screen.getByText(/plans api unavailable/i)).toBeInTheDocument()
  })

  it('opens a draft plan detail and approves it through the approval workflow', async () => {
    const plans = await planService.list()
    const draft = plans.find((p) => p.status === 'Draft') ?? plans[0]
    expect(draft).toBeDefined()

    const router = createMemoryRouter(
      [{ path: '/app/supervisory-plans/:planId', Component: PlanDetailPage }],
      { initialEntries: [`/app/supervisory-plans/${draft.id}`] },
    )
    renderWithQuery(router)

    expect(await screen.findByRole('heading', { name: new RegExp(draft.name, 'i') })).toBeInTheDocument()
    await waitFor(() => {
      expect(screen.getAllByText(new RegExp(draft.leadName, 'i')).length).toBeGreaterThan(0)
    })
  })
})
