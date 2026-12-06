import type { RequiredAuthAction, SessionResult } from '@/services/contracts/AuthService'

export const CHANGE_PASSWORD_PATH = '/account/change-password'
export const MFA_SETUP_PATH = '/account/mfa-setup'

export function pathForRequiredAction(action: RequiredAuthAction): string {
  return action === 'change-password' ? CHANGE_PASSWORD_PATH : MFA_SETUP_PATH
}

/** Where to go after a sign-in (or a completed step): the pending step first, otherwise the workspace. */
export function routeAfterSignIn(result: SessionResult, fallback: string): string {
  return result.requiredAction ? pathForRequiredAction(result.requiredAction) : fallback
}

export function homeFor(result: Pick<SessionResult, 'user'>): string {
  return result.user.portal ? '/portal/dashboard' : '/app/dashboard'
}
