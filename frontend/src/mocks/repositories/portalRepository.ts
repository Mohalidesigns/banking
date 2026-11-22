/**
 * Mock institution-portal repository (Spec §15, §17.4, Phase 6B). Owns ONLY
 * the portal-native mutable session state — message read flags and
 * institution-sent messages, request/notice/directive acknowledgements and
 * responses, portal-uploaded remediation evidence, organisation-user
 * additions and preference edits. Every other portal record is projected
 * live from the shared repositories (returns, correspondence, enforcement,
 * remediation, evidence, institutions) so the portal and the regulator side
 * always tell the SAME story. All state resets via demoDataReset.
 */
import {
  DEFAULT_PORTAL_PREFERENCES,
  PORTAL_MESSAGES,
  PORTAL_ORG_USERS,
  fallbackPreferences,
} from '@/mocks/fixtures/portal.fixture'
import type {
  PortalEvidenceItem,
  PortalMessage,
  PortalOrganisationUser,
  PortalPreferences,
  PortalRequestResponse,
} from '@/types/portal'

const cloneMessage = (m: PortalMessage): PortalMessage => ({ ...m, relatedRefs: [...m.relatedRefs] })
const cloneUser = (u: PortalOrganisationUser): PortalOrganisationUser => ({ ...u })

const messages: PortalMessage[] = PORTAL_MESSAGES.map(cloneMessage)
const users: PortalOrganisationUser[] = PORTAL_ORG_USERS.map(cloneUser)
const preferences: Record<string, PortalPreferences> = Object.fromEntries(
  Object.entries(DEFAULT_PORTAL_PREFERENCES).map(([k, v]) => [k, { ...v }]),
)

// Session-only mutable maps keyed by the shared record's id/reference.
const acknowledgements = new Map<string, { at: string; byName: string; label: string }>()
const requestResponses = new Map<string, PortalRequestResponse[]>()
const remediationEvidence = new Map<string, PortalEvidenceItem[]>()

const idSeq = (): string => `por-${Date.now().toString(16)}-${Math.floor(Math.random() * 1e6).toString(16)}`

export const portalRepository = {
  // Messages ----------------------------------------------------------------
  listMessages(institutionId: string): PortalMessage[] {
    return messages
      .filter((m) => m.institutionId === institutionId)
      .map(cloneMessage)
      .sort((a, b) => b.at.localeCompare(a.at))
  },

  unreadMessageCount(institutionId: string): number {
    return messages.filter((m) => m.institutionId === institutionId && m.direction === 'incoming' && !m.read).length
  },

  markMessageRead(institutionId: string, id: string): void {
    const m = messages.find((x) => x.id === id && x.institutionId === institutionId)
    if (m) m.read = true
  },

  markAllMessagesRead(institutionId: string): void {
    messages.forEach((m) => {
      if (m.institutionId === institutionId) m.read = true
    })
  },

  sendMessage(
    institutionId: string,
    input: { subject: string; body: string; counterpart: string; relatedRefs: string[] },
    byName: string,
  ): PortalMessage {
    const created: PortalMessage = {
      id: idSeq(),
      institutionId,
      subject: input.subject.trim(),
      body: input.body.trim(),
      direction: 'outgoing',
      counterpart: input.counterpart,
      byName,
      at: new Date().toISOString(),
      read: true,
      relatedRefs: [...input.relatedRefs],
      transmissionLabel: 'Sent (demo)',
    }
    messages.unshift(created)
    return cloneMessage(created)
  },

  // Acknowledgements (notices + directives) ---------------------------------
  acknowledge(key: string, byName: string, label: string): { at: string; byName: string; label: string } {
    const entry = { at: new Date().toISOString(), byName, label }
    acknowledgements.set(key, entry)
    return { ...entry }
  },

  getAcknowledgement(key: string): { at: string; byName: string; label: string } | undefined {
    const a = acknowledgements.get(key)
    return a ? { ...a } : undefined
  },

  // Information-request responses -------------------------------------------
  listResponses(requestId: string): PortalRequestResponse[] {
    return (requestResponses.get(requestId) ?? []).map((r) => ({ ...r, attachments: r.attachments.map((a) => ({ ...a })) }))
  },

  addResponse(
    requestId: string,
    input: { text: string; fileName?: string; sizeKb?: number },
    byName: string,
  ): PortalRequestResponse {
    const now = new Date().toISOString()
    const response: PortalRequestResponse = {
      id: idSeq(),
      at: now,
      byName,
      text: input.text.trim(),
      attachments: input.fileName
        ? [
            {
              id: idSeq(),
              fileName: input.fileName.trim(),
              sizeKb: input.sizeKb ?? 0,
              confidentiality: 'Internal',
              storageNote: 'Simulated upload (demo) — no real file is stored.',
            },
          ]
        : [],
      submissionLabel: 'Submitted (demo)',
    }
    const list = requestResponses.get(requestId) ?? []
    list.push(response)
    requestResponses.set(requestId, list)
    return { ...response, attachments: response.attachments.map((a) => ({ ...a })) }
  },

  // Remediation evidence (portal-side simulated uploads) --------------------
  listEvidence(capId: string): PortalEvidenceItem[] {
    return (remediationEvidence.get(capId) ?? []).map((e) => ({ ...e }))
  },

  addEvidence(capId: string, input: { fileName: string; sizeKb: number }, byName: string): PortalEvidenceItem {
    const item: PortalEvidenceItem = {
      id: idSeq(),
      fileName: input.fileName.trim(),
      uploadedAt: new Date().toISOString(),
      uploadedByName: byName,
      storageNote: 'Simulated upload (demo) — no real file is stored.',
    }
    const list = remediationEvidence.get(capId) ?? []
    list.push(item)
    remediationEvidence.set(capId, list)
    return { ...item }
  },

  // Organisation users ------------------------------------------------------
  listUsers(institutionId: string): PortalOrganisationUser[] {
    return users.filter((u) => u.institutionId === institutionId).map(cloneUser)
  },

  addUser(institutionId: string, input: { fullName: string; email: string; jobTitle: string; role: PortalOrganisationUser['role'] }): PortalOrganisationUser {
    const created: PortalOrganisationUser = {
      id: idSeq(),
      institutionId,
      fullName: input.fullName.trim(),
      email: input.email.trim(),
      jobTitle: input.jobTitle.trim(),
      role: input.role,
      active: true,
      lastSignIn: undefined,
      isDemoIdentity: false,
      originLabel: 'Created (demo)',
    }
    users.push(created)
    return cloneUser(created)
  },

  setUserActive(institutionId: string, userId: string, active: boolean): PortalOrganisationUser | undefined {
    const u = users.find((x) => x.id === userId && x.institutionId === institutionId)
    if (!u) return undefined
    u.active = active
    return cloneUser(u)
  },

  // Preferences -------------------------------------------------------------
  getPreferences(institutionId: string, institutionName: string): PortalPreferences {
    return preferences[institutionId] ? { ...preferences[institutionId] } : fallbackPreferences(institutionId, institutionName)
  },

  savePreferences(institutionId: string, patch: Partial<PortalPreferences>): PortalPreferences {
    const current = preferences[institutionId] ?? { ...fallbackPreferences(institutionId, '') }
    const next = { ...current, ...patch }
    preferences[institutionId] = next
    return { ...next }
  },

  // Reset (Spec §17.4) ------------------------------------------------------
  reset(): void {
    messages.length = 0
    PORTAL_MESSAGES.map(cloneMessage).forEach((m) => messages.push(m))
    users.length = 0
    PORTAL_ORG_USERS.map(cloneUser).forEach((u) => users.push(u))
    Object.keys(preferences).forEach((k) => delete preferences[k])
    Object.entries(DEFAULT_PORTAL_PREFERENCES).forEach(([k, v]) => {
      preferences[k] = { ...v }
    })
    acknowledgements.clear()
    requestResponses.clear()
    remediationEvidence.clear()
  },
}
