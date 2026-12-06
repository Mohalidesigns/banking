import {
  AuthError,
  type AuthService,
  type PasswordResetInput,
  type PasswordResetRequestResult,
  type PortalSignInInput,
  type RegulatorSignInInput,
  type SessionResult,
} from '@/services/contracts/AuthService'
import {
  apiFetch,
  ApiRequestError,
  clearSessionTokens,
  DEMO_AUTH_ENABLED,
  getRefreshToken,
  storeSessionTokens,
} from '@/services/api/apiClient'
import { authRepository } from '@/mocks/repositories/authRepository'
import type { DemoRole, DemoUser, Jurisdiction } from '@/types/auth'

interface BackendSessionResponse {
  accessToken: string
  /** Null for restricted (password-change / MFA-enrolment) sessions. */
  refreshToken?: string | null
  expiresIn?: number
  mfaEnrollmentRequired?: boolean
  passwordChangeRequired?: boolean
  user: DemoUser
  jurisdictions: Jurisdiction[]
}

export interface MfaSetupPayload {
  secret: string
  otpauthUri: string
  issuer: string
  accountName: string
}

export interface MfaStatusPayload {
  mfaEnabled: boolean
  mfaVerified: boolean
  message: string
}

export class ApiAuthService implements AuthService {
  private readonly demoAuthEnabled: boolean

  constructor(demoAuthEnabled: boolean = DEMO_AUTH_ENABLED) {
    this.demoAuthEnabled = demoAuthEnabled
  }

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
      storeSessionTokens(res)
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
      storeSessionTokens(res)
      return { user: res.user, jurisdictions: res.jurisdictions }
    } catch (err) {
      if (err instanceof ApiRequestError) {
        throw new AuthError('unknown-institution', err.message)
      }
      throw err
    }
  }

  async signOut(): Promise<void> {
    const refreshToken = getRefreshToken()
    try {
      // Revokes this session's refresh-token family server-side; best effort.
      await apiFetch<void>('/api/v1/auth/logout', {
        method: 'POST',
        body: JSON.stringify({ refreshToken, allSessions: false }),
      })
    } catch {
      // already expired / offline: clearing local tokens still ends the session here
    } finally {
      clearSessionTokens()
    }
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
    if (!this.demoAuthEnabled) {
      return []
    }
    return authRepository.listUsers()
  }

  async switchDemoRole(role: DemoRole): Promise<SessionResult> {
    if (!this.demoAuthEnabled) {
      throw new AuthError(
        'demo-disabled',
        'Demo role switching is disabled outside mock and development builds.',
      )
    }
    const user = authRepository.findFirstByRole(role) ?? authRepository.defaultRegulatorUser()
    if (user.portal) {
      return this.portalSignIn({
        institutionCode: user.portal.institutionCode,
        email: user.email,
        password: 'demo1234',
      })
    }
    return this.signIn({ email: user.email, password: 'demo1234', rememberDevice: false })
  }

  async setupMfa(): Promise<MfaSetupPayload> {
    return apiFetch<MfaSetupPayload>('/api/v1/auth/mfa/setup', { method: 'POST' })
  }

  async verifyMfaSetup(code: string): Promise<MfaStatusPayload> {
    return apiFetch<MfaStatusPayload>('/api/v1/auth/mfa/verify-setup', {
      method: 'POST',
      body: JSON.stringify({ code }),
    })
  }

  async disableMfa(code: string): Promise<MfaStatusPayload> {
    return apiFetch<MfaStatusPayload>('/api/v1/auth/mfa/disable', {
      method: 'POST',
      body: JSON.stringify({ code }),
    })
  }
}
