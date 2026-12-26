import { beforeEach, describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { createMemoryRouter, RouterProvider } from 'react-router'
import axe from 'axe-core'
import { LoginPage } from '@/features/auth/LoginPage'
import { PortalLoginPage } from '@/features/auth/PortalLoginPage'
import { RiskAssessmentsPage } from '@/features/risk/RiskAssessmentsPage'
import { SupervisoryPlansPage } from '@/features/plans/SupervisoryPlansPage'
import { FindingsRegisterPage } from '@/features/findings/FindingsRegisterPage'
import { RemediationPage } from '@/features/remediation/RemediationPage'
import { RouteErrorBoundary } from '@/features/errors/RouteErrorBoundary'
import { authRepository } from '@/mocks/repositories/authRepository'
import { useSessionStore } from '@/store/sessionStore'

async function assertNoA11yViolations(container: HTMLElement) {
  const results = await axe.run(container, {
    rules: {
      // JSDOM does not compute CSS colours / layout
      'color-contrast': { enabled: false },
    },
  })
  const serious = results.violations.filter(
    (v) => v.impact === 'critical' || v.impact === 'serious',
  )
  expect(
    serious.map((v) => `${v.id} (${v.impact}): ${v.help} -> ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`),
  ).toEqual([])
}

function renderRoute(path: string, element: React.ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const router = createMemoryRouter([{ path, element }], { initialEntries: [path] })
  return render(
    <QueryClientProvider client={client}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
}

describe('Core pages accessibility audit (axe-core)', () => {
  beforeEach(() => {
    const director = authRepository.findFirstByRole('director-of-supervision')!
    useSessionStore.getState().startSession({
      user: director,
      jurisdictions: authRepository.jurisdictionsFor(director),
    })
  })

  it('LoginPage has no critical or serious axe violations', async () => {
    const { container } = renderRoute('/login', <LoginPage />)
    await screen.findByRole('button', { name: /^sign in$/i })
    await assertNoA11yViolations(container)
  })

  it('PortalLoginPage has no critical or serious axe violations', async () => {
    const { container } = renderRoute('/portal/login', <PortalLoginPage />)
    await screen.findByRole('heading', { name: /institution sign-in/i })
    await assertNoA11yViolations(container)
  })

  it('RiskAssessmentsPage has no critical or serious axe violations', async () => {
    const { container } = renderRoute('/app/risk-assessments', <RiskAssessmentsPage />)
    await screen.findByText(/assessment register/i)
    await assertNoA11yViolations(container)
  })

  it('SupervisoryPlansPage has no critical or serious axe violations', async () => {
    const { container } = renderRoute('/app/supervisory-plans', <SupervisoryPlansPage />)
    await screen.findByText(/plan register/i)
    await assertNoA11yViolations(container)
  })

  it('FindingsRegisterPage has no critical or serious axe violations', async () => {
    const { container } = renderRoute('/app/findings', <FindingsRegisterPage />)
    await screen.findByRole('heading', { name: /supervisory findings/i })
    await assertNoA11yViolations(container)
  })

  it('RemediationPage has no critical or serious axe violations', async () => {
    const { container } = renderRoute('/app/remediation', <RemediationPage />)
    await screen.findByText(/corrective action register/i)
    await assertNoA11yViolations(container)
  })

  it('RouteErrorBoundary has no critical or serious axe violations', async () => {
    function Boom(): null {
      throw new Error('Audit test error')
    }
    const router = createMemoryRouter(
      [{ path: '/boom', Component: Boom, errorElement: <RouteErrorBoundary /> }],
      { initialEntries: ['/boom'] },
    )
    const { container } = render(<RouterProvider router={router} />)
    await screen.findByRole('alert')
    await assertNoA11yViolations(container)
  })
})
