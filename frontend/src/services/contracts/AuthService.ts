import type { DemoRole, DemoUser, Jurisdiction } from '@/types/auth'

export interface RegulatorSignInInput {
  email: string
  password: string
  /** Visual prototype only — "remember device" checkbox. */
  rememberDevice?: boolean
  /** Authenticator code, sent when the account has MFA enabled. */
  totpCode?: string
}

export interface PortalSignInInput {
  institutionCode: string
  email: string
  password: string
  /** Authenticator code, sent when the account has MFA enabled. */
  totpCode?: string
}

/**
 * A step the backend requires before the session may use the platform. The access token is
 * restricted to the matching endpoint until the step is done (live API only; mocks never set it).
 */
export type RequiredAuthAction = 'change-password' | 'enrol-mfa'

export interface SessionResult {
  user: DemoUser
  /** Authorised jurisdictions for regulator users; empty for portal users. */
  jurisdictions: Jurisdiction[]
  requiredAction?: RequiredAuthAction
}

export interface ChangePasswordInput {
  currentPassword: string
  newPassword: string
}

export interface MfaEnrolment {
  /** Base32 secret for manual entry in an authenticator app. */
  secret: string
  /** otpauth:// URI (for apps that accept a link or QR import). */
  otpauthUri: string
}

export interface PasswordResetRequestResult {
  accepted: boolean
  /** Prototype-honest message, e.g. "Simulated in prototype session". */
  message: string
}

export interface PasswordResetInput {
  email: string
  token: string
  password: string
  confirmPassword: string
}

/**
 * Authentication contract (Spec §18.3). Components and stores depend on this
 * interface only; MockAuthService implements it for the prototype and a
 * future ApiAuthService (OIDC/OAuth, Spec §18.6) will slot in unchanged.
 */
export interface AuthService {
  signIn(input: RegulatorSignInInput): Promise<SessionResult>
  portalSignIn(input: PortalSignInInput): Promise<SessionResult>
  signOut(): Promise<void>
  requestPasswordReset(email: string): Promise<PasswordResetRequestResult>
  resetPassword(input: PasswordResetInput): Promise<PasswordResetRequestResult>
  /** Demo identities offered by the prototype role switcher. */
  listDemoUsers(): Promise<DemoUser[]>
  switchDemoRole(role: DemoRole): Promise<SessionResult>
  /** Verifies and refreshes the active session against the backend on app boot. Returns null if unauthenticated or in mock mode. */
  getCurrentSession(): Promise<SessionResult | null>
  /** Replaces a temporary password; returns the new (unrestricted, unless MFA enrolment follows) session. */
  changePassword(input: ChangePasswordInput): Promise<SessionResult>
  /** Starts authenticator-app enrolment and returns the secret to add to the app. */
  startMfaEnrolment(): Promise<MfaEnrolment>
  /** Confirms enrolment with a code from the app. The user then signs in again with a code. */
  confirmMfaEnrolment(code: string): Promise<void>
}

/** Error carrying a stable code so the UI can react without string matching. */
export class AuthError extends Error {
  constructor(
    public readonly code:
      | 'invalid-email'
      | 'invalid-credentials'
      | 'unknown-institution'
      | 'invalid-reset'
      | 'demo-disabled'
      | 'rate-limited'
      | 'network-error'
      /** Password accepted; an authenticator code is needed to finish signing in. */
      | 'mfa-required'
      | 'invalid-request',
    message: string,
  ) {
    super(message)
    this.name = 'AuthError'
  }
}
