import type { ReactNode } from 'react'
import { Lock, ShieldAlert, TriangleExclamationPoint } from 'lucide-react'
import { StatusBadge, type StatusTone } from '@/components/ui/Badges'
import type { AdminAccountStatus, AuditOutcome, MfaStatus } from '@/types/admin'

/**
 * Shared panels for the §14 administration screens (Phase 6A). Keeps the
 * prototype-honesty labelling in one place: every admin surface is
 * session-only (§17.4), simulated dispatches always read 'Sent (demo)',
 * and permission refusals render a designed note — never a dead end.
 */

/** Small uppercase honesty pill (Spec §17.4/§17.5). */
export function AdminPill({ label = 'Session-only demo data' }: { label?: string }) {
  return (
    <span className="rounded-full bg-accent/15 px-2 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-accent-dark">
      {label}
    </span>
  )
}

/** Designed permission-denied note for roles without the required demo permission. */
export function PermissionNote({ action, hint }: { action: string; hint?: ReactNode }) {
  return (
    <div className="flex items-start gap-3 rounded-xl border border-line bg-card p-5 shadow-card">
      <span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] bg-tint-orange text-warning">
        <Lock className="h-[18px] w-[18px]" />
      </span>
      <div>
        <h3 className="text-sm font-semibold text-ink">Permission required (demo)</h3>
        <p className="mt-1 text-xs leading-relaxed text-ink-secondary">
          Your current demo role cannot perform <span className="font-mono font-semibold">{action}</span> in the
          prototype (Spec §19 role matrix). {hint ?? 'Switch demo role from the topbar avatar menu to explore this screen with the System Administrator identity.'}
        </p>
      </div>
    </div>
  )
}

/** §17.4 honesty note for simulated communications (provisioning emails, dispatches). */
export function SimulatedDispatchNote({ to, subject }: { to: string; subject: string }) {
  return (
    <div className="rounded-lg border border-accent/40 bg-accent/10 p-3">
      <p className="text-xs font-semibold text-ink">
        Provisioning email <span className="rounded-full bg-accent/20 px-2 py-0.5 text-[10px] uppercase tracking-wide text-accent-dark">Sent (demo)</span>
      </p>
      <p className="mt-1 text-[11px] text-ink-secondary">
        To {to} — “{subject}”. Simulated dispatch: no real email, SMS or notification was sent, and nothing is
        stored beyond the prototype session (§17.4).
      </p>
    </div>
  )
}

/** Conflict / separation-of-duties warning list (§14.1 wizard step 4, §14.4). */
export function ConflictWarnings({ warnings }: { warnings: string[] }) {
  if (warnings.length === 0) return null
  return (
    <div className="rounded-lg border border-warning/40 bg-tint-yellow p-3" role="status">
      <p className="flex items-center gap-1.5 text-xs font-semibold text-warning">
        <TriangleExclamationPoint className="h-3.5 w-3.5" aria-hidden="true" />
        Conflict / segregation-of-duties warnings
      </p>
      <ul className="mt-1.5 space-y-1">
        {warnings.map((w) => (
          <li key={w} className="text-[11px] leading-relaxed text-ink-secondary">
            • {w}
          </li>
        ))}
      </ul>
    </div>
  )
}

export const ACCOUNT_STATUS_TONES: Record<AdminAccountStatus, StatusTone> = {
  Active: 'active',
  Suspended: 'overdue',
  Pending: 'planning',
  Deactivated: 'closed',
}

export function AccountStatusBadge({ status }: { status: AdminAccountStatus }) {
  return <StatusBadge status={status} tone={ACCOUNT_STATUS_TONES[status]} />
}

export const MFA_TONES: Record<MfaStatus, StatusTone> = {
  Enabled: 'active',
  Required: 'fieldwork',
  'Not enrolled': 'draft',
}

export function MfaBadge({ status }: { status: MfaStatus }) {
  return <StatusBadge status={status} tone={MFA_TONES[status]} />
}

export const AUDIT_OUTCOME_TONES: Record<AuditOutcome, StatusTone> = {
  Success: 'active',
  Failure: 'overdue',
  Denied: 'overdue',
  Simulated: 'reporting',
}

export function AuditOutcomeBadge({ outcome }: { outcome: AuditOutcome }) {
  return <StatusBadge status={outcome} tone={AUDIT_OUTCOME_TONES[outcome]} />
}

/** Footer honesty reminder rendered on every admin screen (§14/§17.4). */
export function AdminHonestyFooter({ children }: { children?: ReactNode }) {
  return (
    <p className="mt-6 flex items-start gap-2 rounded-lg bg-page p-3 text-[10px] leading-relaxed text-ink-tertiary">
      <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-ink-tertiary" aria-hidden="true" />
      <span>
        {children ??
          'User, role and permission data is mocked for the prototype (Spec §14). Changes persist only for this browser session, reset via Command Centre → Refresh demo data, and are never enforced by a real backend (Spec §18.6).'}
      </span>
    </p>
  )
}
