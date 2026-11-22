import {
  AuthError,
  type AuthService,
  type PasswordResetInput,
  type PasswordResetRequestResult,
  type PortalSignInInput,
  type RegulatorSignInInput,
  type SessionResult,
} from '@/services/contracts/AuthService'
import { apiFetch, ApiRequestError, setAccessToken } from '@/services/api/apiClient'
import { authRepository } from '@/mocks/repositories/authRepository'
import type { DemoRole, DemoUser, Jurisdiction } from '@/types/auth'

interface BackendSessionResponse {
  accessToken: string
  user: DemoUser
  jurisdictions: Jurisdiction[]
}

export class ApiAuthService implements AuthService {
  async signIn(input: RegulatorSignInInput): Promise<SessionResult> {
    try {
      const res = await apiFetch<BackendSessionResponse>('/api/v1/auth/login', {
        method: 'POST',
        body: JSON.stringify({
          email: input.email,
          password: input.password,
          rememberDevice: Boolean(input.rememberDevice),
        }),
      })
      setAccessToken(res.accessToken)
      return { user: res.user, jurisdictions: res.jurisdictions }
    } catch (err) {
      if (err instanceof ApiRequestError) {
        throw new AuthError('invalid-email', err.message)
      }
      throw err
    }
  }

  async portalSignIn(input: PortalSignInInput): Promise<SessionResult> {
    try {
      const res = await apiFetch<BackendSessionResponse>('/api/v1/auth/portal-login', {
        method: 'POST',
        body: JSON.stringify(input),
      })
      setAccessToken(res.accessToken)
      return { user: res.user, jurisdictions: res.jurisdictions }
    } catch (err) {
      if (err instanceof ApiRequestError) {
        throw new AuthError('unknown-institution', err.message)
      }
      throw err
    }
  }

  async signOut(): Promise<void> {
    setAccessToken(null)
  }

  async requestPasswordReset(email: string): Promise<PasswordResetRequestResult> {
    return apiFetch<PasswordResetRequestResult>('/api/v1/auth/password-reset/request', {
      method: 'POST',
      body: JSON.stringify({ email }),
    })
  }

  async resetPassword(input: PasswordResetInput): Promise<PasswordResetRequestResult> {
    if (input.password !== input.confirmPassword) {
      throw new AuthError('invalid-reset', 'Passwords do not match.')
    }
    return { accepted: true, message: 'Password reset submitted.' }
  }

  async listDemoUsers(): Promise<DemoUser[]> {
    return authRepository.listUsers()
  }

  async switchDemoRole(role: DemoRole): Promise<SessionResult> {
    const user = authRepository.findFirstByRole(role) ?? authRepository.defaultRegulatorUser()
    return this.signIn({ email: user.email, password: 'demo1234', rememberDevice: false })
  }
}
