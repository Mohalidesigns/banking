import { useMemo } from 'react'
import { useSessionStore } from '@/store/sessionStore'
import type { PortalActorContext } from '@/types/portal'

/**
 * Signed-in portal identity as a PortalActorContext (actor + institution
 * scope, Spec §15). Returns null when the session is absent or belongs to a
 * regulator user — portal pages render a designed sign-in state instead of
 * guessing an institution (portal screens must ONLY ever act on the
 * selected demo institution's records).
 */
export function usePortalSession(): PortalActorContext | null {
  const user = useSessionStore((s) => s.currentUser)
  return useMemo(() => {
    if (!user || !user.portal) return null
    return {
      actorId: user.id,
      actorName: user.fullName,
      actorRole: user.role,
      portal: user.portal,
    }
  }, [user])
}
