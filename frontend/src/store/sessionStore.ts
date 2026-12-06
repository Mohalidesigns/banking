import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import type { DemoUser, Jurisdiction } from '@/types/auth'
import type { RequiredAuthAction, SessionResult } from '@/services/contracts/AuthService'
import { SESSION_EXPIRED_EVENT } from '@/services/api/apiClient'

/**
 * Global prototype session state (Spec §18.5).
 * Persisted to localStorage under a clearly-namespaced prototype key.
 * No credentials or confidential data are stored (Spec §17.4).
 */
interface SessionState {
  currentUser: DemoUser | null
  /** Set while the backend restricts the session to a password change or MFA enrolment. */
  requiredAction: RequiredAuthAction | null
  jurisdictions: Jurisdiction[]
  jurisdiction: Jurisdiction | null
  sidebarCollapsed: boolean
  /** Nav group id -> expanded. Remembered for the prototype session (Spec §3.2). */
  expandedGroups: Record<string, boolean>
  mobileNavOpen: boolean

  startSession: (result: SessionResult) => void
  endSession: () => void
  setJurisdiction: (jurisdiction: Jurisdiction) => void
  toggleSidebar: () => void
  setSidebarCollapsed: (collapsed: boolean) => void
  toggleGroup: (groupId: string) => void
  setMobileNavOpen: (open: boolean) => void
}

export const useSessionStore = create<SessionState>()(
  persist(
    (set, get) => ({
      currentUser: null,
      requiredAction: null,
      jurisdictions: [],
      jurisdiction: null,
      sidebarCollapsed: false,
      expandedGroups: {},
      mobileNavOpen: false,

      startSession: ({ user, jurisdictions, requiredAction }) =>
        set((state) => ({
          currentUser: user,
          requiredAction: requiredAction ?? null,
          jurisdictions,
          jurisdiction:
            jurisdictions.find((j) => j.id === state.jurisdiction?.id) ??
            jurisdictions[0] ??
            null,
        })),

      endSession: () =>
        set({
          currentUser: null,
          requiredAction: null,
          jurisdictions: [],
          jurisdiction: null,
          mobileNavOpen: false,
        }),

      setJurisdiction: (jurisdiction) => set({ jurisdiction }),

      toggleSidebar: () => set({ sidebarCollapsed: !get().sidebarCollapsed }),

      setSidebarCollapsed: (sidebarCollapsed) => set({ sidebarCollapsed }),

      toggleGroup: (groupId) =>
        set((state) => ({
          expandedGroups: {
            ...state.expandedGroups,
            [groupId]: !(state.expandedGroups[groupId] ?? true),
          },
        })),

      setMobileNavOpen: (mobileNavOpen) => set({ mobileNavOpen }),
    }),
    {
      name: 'atheris-reg-prototype-session',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        currentUser: state.currentUser,
        requiredAction: state.requiredAction,
        jurisdictions: state.jurisdictions,
        jurisdiction: state.jurisdiction,
        sidebarCollapsed: state.sidebarCollapsed,
        expandedGroups: state.expandedGroups,
      }),
    },
  ),
)

// The API client signals when the refresh token can no longer renew the session; route guards
// then send the user back to sign in.
if (typeof window !== 'undefined') {
  window.addEventListener(SESSION_EXPIRED_EVENT, () => useSessionStore.getState().endSession())
}
