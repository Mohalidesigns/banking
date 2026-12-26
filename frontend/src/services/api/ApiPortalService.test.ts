import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { API_BASE_URL } from '@/services/api/apiClient'
import { ApiPortalService } from '@/services/api/ApiPortalService'
import type { PortalActorContext } from '@/types/portal'

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

const actor: PortalActorContext = {
  actorId: 'p-1',
  actorName: 'Grace Mbeki',
  actorRole: 'institution-administrator',
  portal: {
    institutionId: 'inst-1',
    institutionCode: 'MCB-001',
    institutionName: 'Meridian Commercial Bank',
  },
}

describe('6.10 ApiPortalService contract', () => {
  const fetchMock = vi.fn<typeof fetch>()
  const svc = new ApiPortalService()

  beforeEach(() => {
    fetchMock.mockReset()
    vi.stubGlobal('fetch', fetchMock)
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('wires /portal/profile, /portal/documents, /portal/messages, and /portal/users', async () => {
    fetchMock
      .mockResolvedValueOnce(
        json(200, {
          id: 'inst-1',
          code: 'MCB-001',
          legalName: 'Meridian Commercial Bank Plc',
          tradingName: 'Meridian Commercial Bank',
          licenceNumber: 'LIC-001',
          licenceType: 'National',
          licenceStatus: 'Active',
          category: 'Commercial Bank',
          region: 'Lagos',
          registeredAddress: '1 Marina',
          website: 'https://meridian.demo',
          officialContactName: 'Grace Mbeki',
          officialContactEmail: 'grace@meridian.demo',
          liaisonName: 'Grace Mbeki',
          liaisonEmail: 'grace@meridian.demo',
        }),
      )
      .mockResolvedValueOnce(
        json(200, {
          documents: [
            {
              id: 'doc-1',
              reference: 'DOC-2026-1001',
              institutionId: 'inst-1',
              title: 'Audited Financials 2025',
              category: 'Financial Statements',
              handlingClass: 'Confidential',
              fileName: 'afs-2025.pdf',
              uploadedByName: 'Grace Mbeki',
            },
          ],
          withheldRestrictedCount: 2,
        }),
      )
      .mockResolvedValueOnce(
        json(201, {
          id: 'msg-1',
          institutionId: 'inst-1',
          direction: 'Outgoing',
          senderName: 'Grace Mbeki',
          recipientUnit: 'Banking Supervision',
          subject: 'Return Clarification',
          body: 'Attached updated schedule.',
          relatedRef: 'SUB-2026-1001',
          read: true,
        }),
      )
      .mockResolvedValueOnce(
        json(201, {
          id: 'pu-1',
          fullName: 'Ada Obi',
          email: 'ada@meridian.demo',
          roleKey: 'institution-submitter',
          jobTitle: 'Reporting Analyst',
          active: true,
        }),
      )

    const org = await svc.getOrganisation(actor)
    expect(fetchMock.mock.calls[0][0]).toBe(`${API_BASE_URL}/api/v1/portal/profile`)
    expect(org?.tradingName).toBe('Meridian Commercial Bank')

    const docs = await svc.listDocuments(actor)
    expect(docs.suppressedRestrictedCount).toBe(2)
    expect(docs.documents[0].title).toBe('Audited Financials 2025')

    const msg = await svc.sendMessage(actor, {
      subject: 'Return Clarification',
      body: 'Attached updated schedule.',
      topic: 'Banking Supervision',
      relatedRefs: ['SUB-2026-1001'],
    })
    expect(fetchMock.mock.calls[2][0]).toBe(`${API_BASE_URL}/api/v1/portal/messages`)
    expect(msg.direction).toBe('outgoing')

    const user = await svc.addOrganisationUser(actor, {
      fullName: 'Ada Obi',
      email: 'ada@meridian.demo',
      jobTitle: 'Reporting Analyst',
      role: 'Submitter',
    })
    expect(JSON.parse(String(fetchMock.mock.calls[3][1]?.body))).toMatchObject({
      roleKey: 'institution-submitter',
    })
    expect(user.role).toBe('Submitter')
  })
})
