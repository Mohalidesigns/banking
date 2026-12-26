import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { EarlyWarningsPage } from '@/features/early-warnings/EarlyWarningsPage'
import { earlyWarningService } from '@/services/registry'
import { authRepository } from '@/mocks/repositories/authRepository'
import { useSessionStore } from '@/store/sessionStore'

describe('EarlyWarningsPage error handling (6.4)', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    const lead = authRepository.findFirstByRole('supervisory-team-lead')!
    useSessionStore.getState().startSession({
      user: lead,
      jurisdictions: authRepository.jurisdictionsFor(lead),
    })
  })

  it('renders an ErrorState when initial alert loading fails', async () => {
    vi.spyOn(earlyWarningService, 'list').mockRejectedValueOnce(new Error('Surveillance API offline'))
    const router = createMemoryRouter(
      [{ path: '/app/early-warnings', Component: EarlyWarningsPage }],
      { initialEntries: ['/app/early-warnings'] },
    )
    render(<RouterProvider router={router} />)

    expect(await screen.findByRole('alert')).toBeInTheDocument()
    expect(screen.getByText(/could not load early-warning alerts/i)).toBeInTheDocument()
    expect(screen.getByText(/surveillance api offline/i)).toBeInTheDocument()
  })
})
