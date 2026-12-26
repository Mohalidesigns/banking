import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { EvidenceRepositoryPage } from '@/features/evidence/EvidenceRepositoryPage'
import { FindingsRegisterPage } from '@/features/findings/FindingsRegisterPage'
import { RemediationPage } from '@/features/remediation/RemediationPage'
import { remediationService } from '@/services/registry'
import { authRepository } from '@/mocks/repositories/authRepository'
import { useSessionStore } from '@/store/sessionStore'

describe('6.3 Evidence, Findings, and Remediation UI tests', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    const lead = authRepository.findFirstByRole('supervisory-team-lead')!
    useSessionStore.getState().startSession({
      user: lead,
      jurisdictions: authRepository.jurisdictionsFor(lead),
    })
  })

  it('renders EvidenceRepositoryPage with demo evidence records', async () => {
    const router = createMemoryRouter(
      [{ path: '/app/evidence', Component: EvidenceRepositoryPage }],
      { initialEntries: ['/app/evidence'] },
    )
    render(<RouterProvider router={router} />)
    expect(await screen.findByRole('heading', { name: /evidence repository/i })).toBeInTheDocument()
  })

  it('renders FindingsRegisterPage with supervisory findings', async () => {
    const router = createMemoryRouter(
      [{ path: '/app/findings', Component: FindingsRegisterPage }],
      { initialEntries: ['/app/findings'] },
    )
    render(<RouterProvider router={router} />)
    expect(await screen.findByRole('heading', { name: /supervisory findings/i })).toBeInTheDocument()
  })

  it('renders RemediationPage and shows ErrorState when loading fails', async () => {
    vi.spyOn(remediationService, 'list').mockRejectedValueOnce(new Error('Remediation API down'))
    const router = createMemoryRouter(
      [{ path: '/app/remediation', Component: RemediationPage }],
      { initialEntries: ['/app/remediation'] },
    )
    render(<RouterProvider router={router} />)

    expect(await screen.findByRole('alert')).toBeInTheDocument()
    expect(screen.getByText(/could not load corrective actions/i)).toBeInTheDocument()
    expect(screen.getByText(/remediation api down/i)).toBeInTheDocument()
  })
})
