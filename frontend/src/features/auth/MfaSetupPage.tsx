import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Navigate, useNavigate } from 'react-router'
import { CircleExclamationPoint } from 'lucide-react'
import { toast } from '@/components/feedback/toastStore'
import { Button } from '@/components/ui/Button'
import { TextInput } from '@/components/forms/FormControls'
import { authService } from '@/services/mock/MockAuthService'
import { AuthError, type MfaEnrolment } from '@/services/contracts/AuthService'
import { clearSessionTokens } from '@/services/api/apiClient'
import { useSessionStore } from '@/store/sessionStore'

/**
 * One enrolment request at a time: React StrictMode (and quick remounts) run the effect twice, and
 * two concurrent setup calls could leave the screen showing a different key from the one stored.
 */
let enrolmentRequest: Promise<MfaEnrolment> | null = null

function startEnrolmentOnce(): Promise<MfaEnrolment> {
  enrolmentRequest ??= authService.startMfaEnrolment().finally(() => {
    enrolmentRequest = null
  })
  return enrolmentRequest
}

/** Groups a Base32 secret in fours so it is easier to type into an authenticator app. */
function grouped(secret: string): string {
  return secret.replace(/(.{4})/g, '$1 ').trim()
}

/**
 * Authenticator-app enrolment, required for regulator roles when the authority enforces MFA.
 * After confirming, the user signs in again with a code, which gives them a full session.
 */
export function MfaSetupPage() {
  const navigate = useNavigate()
  const currentUser = useSessionStore((s) => s.currentUser)
  const endSession = useSessionStore((s) => s.endSession)
  const [enrolment, setEnrolment] = useState<MfaEnrolment | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [code, setCode] = useState('')
  const [codeError, setCodeError] = useState<string | undefined>()
  const [formError, setFormError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (!currentUser) return
    let active = true
    startEnrolmentOnce()
      .then((e) => {
        if (active) setEnrolment(e)
      })
      .catch((err: unknown) => {
        if (active) setLoadError(err instanceof Error ? err.message : 'Could not start MFA enrolment.')
      })
    return () => {
      active = false
    }
  }, [currentUser])

  if (!currentUser) return <Navigate to="/login" replace />
  const signInPath = currentUser.portal ? '/portal/login' : '/login'

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault()
    setFormError(null)
    if (!/^\d{6}$/.test(code.trim())) {
      setCodeError('Enter the 6-digit code shown in your authenticator app.')
      return
    }
    setCodeError(undefined)
    setSubmitting(true)
    try {
      await authService.confirmMfaEnrolment(code)
      clearSessionTokens()
      endSession()
      toast.success('Authenticator app enabled', 'Sign in again with a new code from the app.')
      navigate(signInPath, { replace: true })
    } catch (err) {
      setFormError(err instanceof AuthError ? err.message : 'Could not verify the code.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="rounded-xl border border-line bg-card p-8 shadow-card">
      <h1 className="text-lg font-bold text-primary">Set up your authenticator app</h1>
      <p className="mt-1 text-xs text-ink-secondary">
        Your authority requires multi-factor authentication. Add this account to an authenticator
        app, then enter the 6-digit code it shows.
      </p>

      {(loadError || formError) && (
        <div
          role="alert"
          className="mt-4 flex items-start gap-2 rounded-lg border border-error/30 bg-tint-red p-3 text-xs text-error"
        >
          <CircleExclamationPoint className="mt-px h-4 w-4 shrink-0" aria-hidden="true" />
          {loadError ?? formError}
        </div>
      )}

      {!enrolment && !loadError && (
        <p className="mt-5 text-xs text-ink-secondary" role="status">
          Preparing your setup key…
        </p>
      )}

      {enrolment && (
        <>
          <div className="mt-5 rounded-lg border border-line bg-page p-4">
            <p className="text-[11px] font-semibold text-ink-secondary">Setup key (enter manually)</p>
            <p className="mt-1 font-mono text-sm break-all text-ink" data-testid="mfa-secret">
              {grouped(enrolment.secret)}
            </p>
            <a
              href={enrolment.otpauthUri}
              className="mt-2 inline-block text-xs font-medium text-primary-surface hover:text-primary hover:underline"
            >
              Open in an authenticator app on this device
            </a>
          </div>

          <form onSubmit={onSubmit} noValidate className="mt-5 flex flex-col gap-4">
            <TextInput
              label="6-digit code"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
              error={codeError}
              required
              className="font-mono tracking-widest"
            />
            <Button type="submit" variant="primary" loading={submitting} className="w-full py-2.5">
              {submitting ? 'Verifying…' : 'Verify and enable'}
            </Button>
          </form>
        </>
      )}
    </div>
  )
}
