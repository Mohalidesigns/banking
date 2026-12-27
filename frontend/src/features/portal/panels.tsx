import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { Lock, ShieldAlert } from 'lucide-react'
import { StatusBadge, type StatusTone } from '@/components/ui/Badges'
import { PORTAL_LABELS } from '@/mocks/fixtures/portal.fixture'
import { USE_LIVE_API } from '@/services/api/apiClient'

/**
 * Shared panels for the §15 institution-portal screens (Phase 6B). Keeps
 * the prototype-honesty labelling in one place: every portal surface is
 * session-only (§17.4), simulated uploads always read 'Simulated upload
 * (demo)', submissions 'Submitted (demo)', messages 'Sent (demo)', and
 * permission refusals render a designed note — never a dead end.
 */

/** Small uppercase honesty pill (Spec §17.4/§17.5). Hidden in live API mode. */
export function PortalPill({ label = 'Demo data — fictional institution' }: { label?: string }) {
  if (USE_LIVE_API) return null
  return (
    <span className="rounded-full bg-accent/15 px-2 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-accent-dark">
      {label}
    </span>
  )
}

/** Permanent §17.4 label pill for simulated actions. Hidden in live API mode. */
export function DemoActionPill({ label }: { label: string }) {
  if (USE_LIVE_API) return null
  return (
    <span className="inline-flex items-center rounded-full bg-tint-blue px-2 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-primary">
      {label}
    </span>
  )
}

/** Designed permission note for portal roles without the required action. */
export function PortalPermissionNote({ action, hint }: { action: string; hint?: ReactNode }) {
  return (
    <div className="flex items-start gap-3 rounded-xl border border-line bg-card p-5 shadow-card">
      <span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] bg-tint-orange text-warning">
        <Lock className="h-[18px] w-[18px]" />
      </span>
      <div>
        <h3 className="text-sm font-semibold text-ink">Permission required (demo)</h3>
        <p className="mt-1 text-xs leading-relaxed text-ink-secondary">
          Your institution demo role cannot perform <span className="font-mono font-semibold">{action}</span> in the
          prototype (Spec §19 role matrix). {hint ?? 'Ask your institution administrator, or switch demo role from the regulator workspace role switcher to explore this screen.'}
        </p>
      </div>
    </div>
  )
}

/** Designed state when a portal page is rendered without a portal session. */
export function PortalSignInRequired() {
  return (
    <div className="flex items-start gap-3 rounded-xl border border-line bg-card p-5 shadow-card">
      <span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] bg-tint-blue text-primary">
        <Lock className="h-[18px] w-[18px]" />
      </span>
      <div>
        <h3 className="text-sm font-semibold text-ink">Portal session required</h3>
        <p className="mt-1 text-xs leading-relaxed text-ink-secondary">
          This screen is only available to signed-in institution users of a demo institution.
        </p>
        <Link
          to="/portal/login"
          className="mt-3 inline-flex rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-white hover:bg-primary-light"
        >
          Go to portal sign-in
        </Link>
      </div>
    </div>
  )
}

/** Story-anchor reference chip; renders as a link when a portal route exists. */
export function RefChip({ reference, label, to }: { reference: string; label?: string; to?: string }) {
  const body = (
    <span className="inline-flex items-center gap-1 rounded-full border border-line bg-page px-2 py-0.5 font-mono text-[10px] font-semibold text-ink-secondary">
      {reference}
      {label && <span className="font-sans font-normal">· {label}</span>}
    </span>
  )
  if (!to) return body
  return (
    <Link to={to} className="cursor-pointer transition-colors hover:opacity-80">
      {body}
    </Link>
  )
}

/** Resolve a story-anchor reference to its portal deep link (cross-wiring,
 *  Phase 6B). Regulator-only record kinds intentionally resolve to null and
 *  render as plain chips — the portal never links into /app routes. */
export function portalRouteForRef(reference: string): string | undefined {
  if (reference.startsWith('SUB-')) return `/portal/returns?ref=${reference}`
  if (reference.startsWith('CAP-')) return `/portal/remediation?ref=${reference}`
  if (reference.startsWith('DIR-')) return `/portal/directives?ref=${reference}`
  if (reference.startsWith('COR-')) return `/portal/requests?ref=${reference}`
  if (reference.startsWith('EXM-')) return '/portal/examination-notices'
  return undefined
}

/** RefChip that auto-resolves its portal deep link from the reference. */
export function StoryRefChip({ reference, label }: { reference: string; label?: string }) {
  return <RefChip reference={reference} label={label} to={portalRouteForRef(reference)} />
}

/** Tone map shared by portal status badges (colour is never decorative). */
export const PORTAL_STATUS_TONES: Record<string, StatusTone> = {
  'Response Required': 'fieldwork',
  'Responded (demo)': 'active',
  Closed: 'closed',
  Open: 'planning',
  'In Progress': 'active',
  Overdue: 'overdue',
  Validated: 'completed',
  Submitted: 'active',
  'Due Soon': 'planning',
  'In Review': 'fieldwork',
  Accepted: 'completed',
  Rejected: 'overdue',
  'Returned for Correction': 'overdue',
  'Awaiting Review': 'planning',
  Issued: 'reporting',
  Acknowledged: 'active',
  Complied: 'completed',
  Escalated: 'overdue',
  Sent: 'active',
  Received: 'planning',
}

export function PortalStatusBadge({ status }: { status: string }) {
  const display = USE_LIVE_API ? status.replace(/\s*\(demo\)$/i, '') : status
  return <StatusBadge status={display} tone={PORTAL_STATUS_TONES[status] ?? PORTAL_STATUS_TONES[display]} />
}

/** Footer honesty reminder rendered on every portal screen (§15/§17.4). Hidden in live API mode. */
export function PortalHonestyFooter({ children }: { children?: ReactNode }) {
  if (USE_LIVE_API) return null
  return (
    <p className="mt-6 flex items-start gap-2 rounded-lg bg-card p-3 text-[10px] leading-relaxed text-ink-tertiary shadow-subtle">
      <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-ink-tertiary" aria-hidden="true" />
      <span>
        {children ??
          `Institution portal demo (Spec §15) — fictional institution, fictional data. Actions are simulated and persist only for this browser session (${PORTAL_LABELS.noRealTransmission}). Reset via the regulator workspace's Refresh demo data action.`}
      </span>
    </p>
  )
}
