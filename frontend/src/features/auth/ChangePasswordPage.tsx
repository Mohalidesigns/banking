import { useState } from 'react'
import type { FormEvent } from 'react'
import { Navigate, useNavigate } from 'react-router'
import { Check, CircleExclamationPoint } from 'lucide-react'
import { toast } from '@/components/feedback/toastStore'
import { Button } from '@/components/ui/Button'
import { TextInput } from '@/components/forms/FormControls'
import { authService } from '@/services/mock/MockAuthService'
import { AuthError } from '@/services/contracts/AuthService'
import { useSessionStore } from '@/store/sessionStore'
import { cx } from '@/utils/cx'
import { homeFor, routeAfterSignIn } from '@/features/auth/requiredAction'

/** Mirrors the backend PasswordPolicy: 12+ characters using three of four character classes. */
const CLASS_TESTS = [/[A-Z]/, /[a-z]/, /\d/, /[^A-Za-z0-9]/]
const RULES = [
  { id: 'length', label: 'At least 12 characters', test: (p: string) => p.length >= 12 },
  {
    id: 'classes',
    label: 'Three of: upper case, lower case, numbers, symbols',
    test: (p: string) => CLASS_TESTS.filter((r) => r.test(p)).length >= 3,
  },
]

/**
 * Shown after signing in with a temporary password. The backend restricts the session to this
 * step until the password is changed.
 */
export function ChangePasswordPage() {
  const navigate = useNavigate()
  const currentUser = useSessionStore((s) => s.currentUser)
  const startSession = useSessionStore((s) => s.startSession)
  const [current, setCurrent] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [errors, setErrors] = useState<Record<string, string | undefined>>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  if (!currentUser) return <Navigate to="/login" replace />

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault()
    setFormError(null)
    const next: Record<string, string | undefined> = {}
    if (!current) next.current = 'Enter the temporary password you signed in with.'
    if (!RULES.every((r) => r.test(password))) next.password = 'Password does not meet the rules below.'
    else if (password === current) next.password = 'Choose a password different from the temporary one.'
    if (password !== confirm) next.confirm = 'Passwords do not match.'
    setErrors(next)
    if (Object.values(next).some(Boolean)) return
    setSubmitting(true)
    try {
      const result = await authService.changePassword({ currentPassword: current, newPassword: password })
      startSession(result)
      toast.success('Password changed', 'Your new password is active.')
      navigate(routeAfterSignIn(result, homeFor(result)), { replace: true })
    } catch (err) {
      setFormError(err instanceof AuthError ? err.message : 'Could not change the password.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="rounded-xl border border-line bg-card p-8 shadow-card">
      <h1 className="text-lg font-bold text-primary">Set your own password</h1>
      <p className="mt-1 text-xs text-ink-secondary">
        You signed in with a temporary password. Choose a new one to continue.
      </p>

      {formError && (
        <div
          role="alert"
          className="mt-4 flex items-start gap-2 rounded-lg border border-error/30 bg-tint-red p-3 text-xs text-error"
        >
          <CircleExclamationPoint className="mt-px h-4 w-4 shrink-0" aria-hidden="true" />
          {formError}
        </div>
      )}

      <form onSubmit={onSubmit} noValidate className="mt-5 flex flex-col gap-4">
        <TextInput
          label="Temporary password"
          type="password"
          autoComplete="current-password"
          value={current}
          onChange={(e) => setCurrent(e.target.value)}
          error={errors.current}
          required
        />
        <TextInput
          label="New password"
          type="password"
          autoComplete="new-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={errors.password}
          required
        />
        <ul className="flex flex-col gap-1" aria-label="Password rules">
          {RULES.map((rule) => {
            const met = rule.test(password)
            return (
              <li
                key={rule.id}
                className={cx('flex items-center gap-1.5 text-[11px]', met ? 'text-success' : 'text-ink-secondary')}
              >
                <span
                  aria-hidden="true"
                  className={cx(
                    'flex h-3.5 w-3.5 items-center justify-center rounded-full border',
                    met ? 'border-success bg-tint-green' : 'border-gray-300',
                  )}
                >
                  {met && <Check className="h-2.5 w-2.5" />}
                </span>
                {rule.label}
              </li>
            )
          })}
        </ul>
        <TextInput
          label="Confirm new password"
          type="password"
          autoComplete="new-password"
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          error={errors.confirm}
          required
        />
        <Button type="submit" variant="primary" loading={submitting} className="w-full py-2.5">
          {submitting ? 'Saving…' : 'Save new password'}
        </Button>
      </form>
    </div>
  )
}
