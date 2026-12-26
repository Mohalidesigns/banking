import { useEffect } from 'react'
import { RouterProvider } from 'react-router'
import { router } from '@/app/router'
import { USE_LIVE_API, getAccessToken, getRefreshToken } from '@/services/api/apiClient'
import { authService } from '@/services/mock/MockAuthService'
import { useSessionStore } from '@/store/sessionStore'

export default function App() {
  useEffect(() => {
    if (!USE_LIVE_API) return
    const hasTokens = Boolean(getAccessToken() || getRefreshToken())
    if (!hasTokens) {
      if (useSessionStore.getState().currentUser) {
        useSessionStore.getState().endSession()
      }
      return
    }
    let cancelled = false
    void authService
      .getCurrentSession()
      .then((session) => {
        if (cancelled) return
        if (session) {
          useSessionStore.getState().startSession(session)
        } else {
          useSessionStore.getState().endSession()
        }
      })
      .catch(() => {
        // Keep current session on transient network failure; next API call will reconcile.
      })
    return () => {
      cancelled = true
    }
  }, [])

  return <RouterProvider router={router} />
}
