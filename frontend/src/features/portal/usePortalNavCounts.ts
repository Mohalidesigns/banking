import { useEffect, useState } from 'react'
import { portalService } from '@/services/registry'
import type { PortalActorContext } from '@/types/portal'

/**
 * Live badge counts for the portal sidebar (Phase 6B cross-wiring). Derived
 * from the SAME PortalService projections the screens read, so the counts
 * never drift from the pages. Only actionable/unread items are counted:
 * outstanding information requests, actionable returns, unread messages and
 * open remediation. Counts refresh whenever the session changes; prototype
 * latency is fine for a sidebar badge.
 */
export type PortalNavCounts = Partial<Record<string, number>>

export function usePortalNavCounts(session: PortalActorContext | null): PortalNavCounts {
  const [counts, setCounts] = useState<PortalNavCounts>({})
  const actorId = session?.actorId ?? null
  const institutionId = session?.portal.institutionId ?? null

  useEffect(() => {
    if (!session || !actorId || !institutionId) {
      setCounts({})
      return
    }
    let cancelled = false
    void (async () => {
      try {
        const [requests, returns, messages, remediation] = await Promise.all([
          portalService.listInformationRequests(session),
          portalService.listReturns(session),
          portalService.listMessages(session),
          portalService.listRemediation(session),
        ])
        if (cancelled) return
        const next: PortalNavCounts = {}
        const outstanding = requests.filter((r) => r.status === 'Response Required').length
        if (outstanding > 0) next['/portal/requests'] = outstanding
        const actionable = returns.filter((r) => r.actionable).length
        if (actionable > 0) next['/portal/returns'] = actionable
        const unread = messages.filter((m) => m.direction === 'incoming' && !m.read).length
        if (unread > 0) next['/portal/messages'] = unread
        const openRemediation = remediation.filter((c) => c.status !== 'Closed' && c.status !== 'Validated').length
        if (openRemediation > 0) next['/portal/remediation'] = openRemediation
        setCounts(next)
      } catch {
        if (!cancelled) setCounts({})
      }
    })()
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- keyed on stable identity primitives to prevent re-fetch loops
  }, [actorId, institutionId])

  return counts
}
