import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { RouteErrorBoundary } from '@/features/errors/RouteErrorBoundary'
import { isChunkLoadError } from '@/features/errors/chunkError'
import { ApiNetworkError, ApiRequestError } from '@/services/api/apiClient'

function renderWithThrown(error: unknown) {
  function Boom(): null {
    throw error
  }
  const router = createMemoryRouter(
    [
      {
        path: '/boom',
        Component: Boom,
        errorElement: <RouteErrorBoundary />,
      },
    ],
    { initialEntries: ['/boom'] },
  )
  render(<RouterProvider router={router} />)
}

describe('RouteErrorBoundary', () => {
  it('renders a clear message for generic errors', () => {
    renderWithThrown(new Error('Unexpected render failure'))
    expect(screen.getByRole('alert')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /something went wrong/i })).toBeInTheDocument()
    expect(screen.getByText('Unexpected render failure')).toBeInTheDocument()
  })

  it('recognises chunk-load failures and prompts to reload latest version', () => {
    const err = new TypeError('Failed to fetch dynamically imported module: https://app/assets/x.js')
    expect(isChunkLoadError(err)).toBe(true)
    renderWithThrown(err)
    expect(screen.getByRole('heading', { name: /application updated/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /reload latest version/i })).toBeInTheDocument()
  })

  it('renders tailored messages for API network and 403 errors', () => {
    renderWithThrown(new ApiNetworkError('Offline'))
    expect(screen.getByRole('heading', { name: /connection unavailable/i })).toBeInTheDocument()

    renderWithThrown(
      new ApiRequestError({
        status: 403,
        error: 'Forbidden',
        code: 'FORBIDDEN',
        message: 'Insufficient role',
        path: '/api/v1/plans',
      }),
    )
    expect(screen.getByRole('heading', { name: /access restricted/i })).toBeInTheDocument()
  })
})
