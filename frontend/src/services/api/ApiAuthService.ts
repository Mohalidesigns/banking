import {
  AuthError,
  type AuthService,
  type ChangePasswordInput,
  type MfaEnrolment,
  type RequiredAuthAction,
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

/** Maps the backend's restricted-session flags to the step the UI must route to. */
export function requiredActionOf(res: BackendSessionResponse): RequiredAuthAction | undefined {
  if (res.passwordChangeRequired) return 'change-password'
  if (res.mfaEnrollmentRequired) return 'enrol-mfa'
  return undefined
}

function toSessionResult(res: BackendSessionResponse): SessionResult {
  storeSessionTokens(res)
  const requiredAction = requiredActionOf(res)
  return { user: res.user, jurisdictions: res.jurisdictions, ...(requiredAction ? { requiredAction } : {}) }
}

/** The backend answers MFA-enabled sign-ins that lack a code with a 400 whose message starts MFA_REQUIRED. */
function signInError(err: ApiRequestError, fallback: 'invalid-email' | 'unknown-institution'): AuthError {
  if (err.message.startsWith('MFA_REQUIRED')) {
    return new AuthError('mfa-required', 'Enter the 6-digit code from your authenticator app.')
  }
  if (err.status === 429) {
    return new AuthError(fallback, 'Too many failed attempts. Wait a few minutes and try again.')
  }
  return new AuthError(fallback, err.message)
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
          ...(input.totpCode ? { totpCode: input.totpCode.trim() } : {}),
        }),
      })
      return toSessionResult(res)
    } catch (err) {
      if (err instanceof ApiRequestError) {
        throw signInError(err, 'invalid-email')
      }
      throw err
    }
  }

  async portalSignIn(input: PortalSignInInput): Promise<SessionResult> {
    try {
      const res = await apiFetch<BackendSessionResponse>('/api/v1/auth/portal-login', {
        method: 'POST',
        body: JSON.stringify({ ...input, totpCode: input.totpCode?.trim() || undefined }),
      })
      return toSessionResult(res)
    } catch (err) {
      if (err instanceof ApiRequestError) {
        throw signInError(err, 'unknown-institution')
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

  async changePassword(input: ChangePasswordInput): Promise<SessionResult> {
    try {
      const res = await apiFetch<BackendSessionResponse>('/api/v1/auth/change-password', {
        method: 'POST',
        body: JSON.stringify(input),
      })
      return toSessionResult(res)
    } catch (err) {
      if (err instanceof ApiRequestError) throw new AuthError('invalid-request', err.message)
      throw err
    }
  }

  async startMfaEnrolment(): Promise<MfaEnrolment> {
    const res = await this.setupMfa()
    return { secret: res.secret, otpauthUri: res.otpauthUri }
  }

  async confirmMfaEnrolment(code: string): Promise<void> {
    try {
      await this.verifyMfaSetup(code.trim())
    } catch (err) {
      if (err instanceof ApiRequestError) throw new AuthError('invalid-request', err.message)
      throw err
    }
  }
}
