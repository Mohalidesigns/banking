import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { LoginPage } from '@/features/auth/LoginPage'
import { ChangePasswordPage } from '@/features/auth/ChangePasswordPage'
import { MfaSetupPage } from '@/features/auth/MfaSetupPage'
import { CHANGE_PASSWORD_PATH, MFA_SETUP_PATH } from '@/features/auth/requiredAction'
import { RegulatorLayout } from '@/layouts/RegulatorLayout'
import { authService } from '@/services/mock/MockAuthService'
import { AuthError, type SessionResult } from '@/services/contracts/AuthService'
import { useSessionStore } from '@/store/sessionStore'
import type { DemoUser } from '@/types/auth'

const regulator = { id: 'u1', fullName: 'Ada Examiner', email: 'ada@meridia-central.gov', role: 'examiner' } as DemoUser

function session(requiredAction?: SessionResult['requiredAction']): SessionResult {
  return { user: regulator, jurisdictions: [], ...(requiredAction ? { requiredAction } : {}) }
}

function renderAt(path: string) {
  const router = createMemoryRouter(
    [
      { path: '/login', Component: LoginPage },
      { path: CHANGE_PASSWORD_PATH, Component: ChangePasswordPage },
      { path: MFA_SETUP_PATH, Component: MfaSetupPage },
      { path: '/app', Component: RegulatorLayout, children: [{ path: 'dashboard', element: <h1>Dashboard stub</h1> }] },
    ],
    { initialEntries: [path] },
  )
  render(<RouterProvider router={router} />)
}

async function signIn(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText(/email address/i), 'ada@meridia-central.gov')
  await user.type(screen.getByLabelText(/^password/i), 'Temp-Pass-123')
  await user.click(screen.getByRole('button', { name: /^sign in$/i }))
}

describe('restricted sign-in steps', () => {
  beforeEach(() => {
    useSessionStore.setState({ currentUser: null, requiredAction: null, jurisdictions: [], jurisdiction: null })
    localStorage.clear()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('sends a temporary-password sign-in to the change-password step, then on', async () => {
    vi.spyOn(authService, 'signIn').mockResolvedValue(session('change-password'))
    const change = vi.spyOn(authService, 'changePassword').mockResolvedValue(session('enrol-mfa'))
    vi.spyOn(authService, 'startMfaEnrolment').mockResolvedValue({ secret: 'ABCDEFGH', otpauthUri: 'otpauth://totp/x' })
    const user = userEvent.setup()
    renderAt('/login')

    await signIn(user)
    expect(await screen.findByRole('heading', { name: /set your own password/i })).toBeInTheDocument()

    await user.type(screen.getByLabelText(/temporary password/i), 'Temp-Pass-123')
    await user.type(screen.getByLabelText(/^new password/i), 'short')
    await user.type(screen.getByLabelText(/confirm new password/i), 'short')
    await user.click(screen.getByRole('button', { name: /save new password/i }))
    expect(screen.getByText(/does not meet the rules/i)).toBeInTheDocument()
    expect(change).not.toHaveBeenCalled()

    await user.clear(screen.getByLabelText(/^new password/i))
    await user.clear(screen.getByLabelText(/confirm new password/i))
    await user.type(screen.getByLabelText(/^new password/i), 'Brand-New-Pass-77')
    await user.type(screen.getByLabelText(/confirm new password/i), 'Brand-New-Pass-77')
    await user.click(screen.getByRole('button', { name: /save new password/i }))

    expect(change).toHaveBeenCalledWith({ currentPassword: 'Temp-Pass-123', newPassword: 'Brand-New-Pass-77' })
    // The backend can require MFA enrolment next; the UI follows it.
    expect(await screen.findByRole('heading', { name: /set up your authenticator app/i })).toBeInTheDocument()
    expect(screen.getByTestId('mfa-secret')).toHaveTextContent('ABCD EFGH')
  }, 20_000) // types into six fields; the default 5s is too tight on a loaded CI runner

  it('confirms MFA enrolment and returns the user to sign in', async () => {
    useSessionStore.getState().startSession(session('enrol-mfa'))
    vi.spyOn(authService, 'startMfaEnrolment').mockResolvedValue({ secret: 'ABCDEFGH', otpauthUri: 'otpauth://totp/x' })
    const confirm = vi.spyOn(authService, 'confirmMfaEnrolment').mockResolvedValue()
    const user = userEvent.setup()
    renderAt(MFA_SETUP_PATH)

    await user.type(await screen.findByLabelText(/6-digit code/i), '123456')
    await user.click(screen.getByRole('button', { name: /verify and enable/i }))

    expect(confirm).toHaveBeenCalledWith('123456')
    expect(await screen.findByRole('heading', { name: /sign in to atheris reg/i })).toBeInTheDocument()
    expect(useSessionStore.getState().currentUser).toBeNull()
  })

  it('keeps a restricted session out of the workspace', async () => {
    useSessionStore.getState().startSession(session('change-password'))
    renderAt('/app/dashboard')
    expect(await screen.findByRole('heading', { name: /set your own password/i })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: /dashboard stub/i })).not.toBeInTheDocument()
  })

  it('asks for an authenticator code when the account has MFA, then sends it', async () => {
    const signInSpy = vi
      .spyOn(authService, 'signIn')
      .mockRejectedValueOnce(new AuthError('mfa-required', 'Enter the 6-digit code from your authenticator app.'))
      .mockResolvedValueOnce(session())
    const user = userEvent.setup()
    renderAt('/login')

    await signIn(user)
    const codeField = await screen.findByLabelText(/authenticator code/i)
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()

    await user.type(codeField, '654321')
    await user.click(screen.getByRole('button', { name: /^sign in$/i }))

    await waitFor(() => expect(signInSpy).toHaveBeenCalledTimes(2))
    expect(signInSpy.mock.calls[1][0]).toMatchObject({ totpCode: '654321' })
  })
})
