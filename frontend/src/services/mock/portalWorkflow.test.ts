import { beforeEach, describe, expect, it } from 'vitest'
import { portalService } from '@/services/mock/MockPortalService'
import { resetAllDemoData } from '@/mocks/repositories/demoDataReset'
import { DemoPermissionError } from '@/services/contracts/errors'
import { DEMO_USERS } from '@/mocks/fixtures/identity.fixture'
import { evidenceRepository } from '@/mocks/repositories/evidenceRepository'
import { enforcementRepository } from '@/mocks/repositories/enforcementRepository'
import { regulatoryRepository } from '@/mocks/repositories/regulatoryRepository'
import { returnsRepository } from '@/mocks/repositories/returnsRepository'
import { remediationRepository } from '@/mocks/repositories/remediationRepository'
import { institutionRepository } from '@/mocks/repositories/institutionRepository'
import type { PortalActorContext } from '@/types/portal'
import type { DemoUser } from '@/types/auth'

/**
 * Portal service workflow tests (Phase 6B, Spec §15/§11.4/§19).
 * Proves: the three institution roles' gating matrix, institution scoping
 * (portal context only — cross-institution reads never resolve), the
 * no-leak rules (drafts, internal deliberations and regulator-only fields
 * are never projected), the simulated mutation flows with their §17.4
 * labels landing in the SHARED repositories, and full demo-data reset.
 */

const admin = DEMO_USERS.find((u) => u.role === 'institution-administrator')! // Meridian MCB-001
const submitter = DEMO_USERS.find((u) => u.role === 'institution-submitter')! // Northstar NMB-002
const viewer = DEMO_USERS.find((u) => u.role === 'institution-viewer')! // Crestline CPB-004

const actor = (u: DemoUser): PortalActorContext => ({
  actorId: u.id,
  actorName: u.fullName,
  actorRole: u.role,
  portal: u.portal!,
})

const regulatorActor: PortalActorContext = {
  actorId: 'regulator-1',
  actorName: 'Nosy Regulator',
  actorRole: 'examiner',
  portal: admin.portal!,
}

beforeEach(() => {
  resetAllDemoData()
})

describe('portal access gating (§19)', () => {
  it('refuses regulator roles on every portal surface, even with a portal context attached', async () => {
    await expect(portalService.dashboard(regulatorActor)).rejects.toBeInstanceOf(DemoPermissionError)
    await expect(portalService.listReturns(regulatorActor)).rejects.toBeInstanceOf(DemoPermissionError)
    await expect(portalService.listInformationRequests(regulatorActor)).rejects.toBeInstanceOf(DemoPermissionError)
    await expect(portalService.listDirectives(regulatorActor)).rejects.toBeInstanceOf(DemoPermissionError)
    await expect(portalService.listMessages(regulatorActor)).rejects.toBeInstanceOf(DemoPermissionError)
    await expect(portalService.getProfile(regulatorActor)).rejects.toBeInstanceOf(DemoPermissionError)
  })

  it('lets the viewer read but refuses every mutation', async () => {
    const v = actor(viewer)
    await expect(portalService.dashboard(v)).resolves.toBeDefined()
    await expect(portalService.listDocuments(v)).resolves.toBeDefined()
    await expect(
      portalService.submitReturn(v, 'any', { fileName: 'x.xlsx', sizeKb: 1, certificationNote: '' }),
    ).rejects.toBeInstanceOf(DemoPermissionError)
    await expect(
      portalService.respondToInformationRequest(v, 'any', { text: 'x' }),
    ).rejects.toBeInstanceOf(DemoPermissionError)
    await expect(
      portalService.submitRemediationUpdate(v, 'any', { text: 'x' }),
    ).rejects.toBeInstanceOf(DemoPermissionError)
    await expect(portalService.sendMessage(v, { subject: 's', body: 'b', topic: 't', relatedRefs: [] })).rejects.toBeInstanceOf(
      DemoPermissionError,
    )
    await expect(
      portalService.addOrganisationUser(v, { fullName: 'A', email: 'a@b.demo', jobTitle: 't', role: 'Viewer' }),
    ).rejects.toBeInstanceOf(DemoPermissionError)
    await expect(portalService.savePreferences(v, { returnReminderDays: 9 })).rejects.toBeInstanceOf(DemoPermissionError)
  })

  it('lets the submitter lodge content but never administer users or the profile', async () => {
    const s = actor(submitter)
    await expect(portalService.listReturns(s)).resolves.toBeDefined()
    await expect(
      portalService.addOrganisationUser(s, { fullName: 'A', email: 'a@b.demo', jobTitle: 't', role: 'Viewer' }),
    ).rejects.toBeInstanceOf(DemoPermissionError)
    await expect(portalService.setOrganisationUserActive(s, 'x', false)).rejects.toBeInstanceOf(DemoPermissionError)
    await expect(portalService.savePreferences(s, { returnReminderDays: 9 })).rejects.toBeInstanceOf(DemoPermissionError)
  })

  it('grants the administrator the full portal surface', async () => {
    const a = actor(admin)
    await expect(portalService.getProfile(a)).resolves.toBeDefined()
    await expect(portalService.listOrganisationUsers(a)).resolves.toBeDefined()
    const created = await portalService.addOrganisationUser(a, {
      fullName: 'Ada Demon',
      email: 'ada.demon@meridianbank.demo',
      jobTitle: 'Analyst',
      role: 'Submitter',
    })
    expect(created.originLabel).toBe('Created (demo)')
    // Never deactivate your own signed-in demo identity.
    const self = (await portalService.listOrganisationUsers(a)).find((u) => u.id === a.actorId)
    expect(self).toBeUndefined() // seeded ids differ from the §19 identity ids by design
    await expect(portalService.setOrganisationUserActive(a, a.actorId, false)).resolves.toBeUndefined()
  })
})

describe('institution scoping (§15 — selected demo institution only)', () => {
  it('projects only the scoped institution\'s records per persona', async () => {
    const meridian = await portalService.listInformationRequests(actor(admin))
    expect(meridian.map((r) => r.reference).sort()).toEqual(['COR-2026-001', 'COR-2026-012'])
    const northstar = await portalService.listInformationRequests(actor(submitter))
    expect(northstar.map((r) => r.reference)).toEqual(['COR-2026-013'])
    const crestline = await portalService.listInformationRequests(actor(viewer))
    expect(crestline).toHaveLength(0) // COR-2026-005 is a regulator draft — never projected
  })

  it('never resolves another institution\'s record by id', async () => {
    const meridianReturns = await portalService.listReturns(actor(admin))
    const northstarReturn = meridianReturns.find((r) => r.reference === 'SUB-2026-0144')
    expect(northstarReturn).toBeUndefined()
    // Grab a real Northstar submission id from the shared repository and
    // prove the Meridian-scoped actor cannot read it.
    const nsSub = returnsRepository.list().find((s) => s.reference === 'SUB-2026-0144')!
    await expect(portalService.getReturn(actor(admin), nsSub.id)).resolves.toBeUndefined()
    await expect(portalService.submitReturn(actor(admin), nsSub.id, { fileName: 'x', sizeKb: 1, certificationNote: '' })).resolves.toBeUndefined()
    // Meridian's CAP-2026-003 is invisible to the Northstar submitter.
    const cap = remediationRepository.getByReference('CAP-2026-003')!
    await expect(portalService.getRemediation(actor(submitter), cap.id)).resolves.toBeUndefined()
    // Crestline's viewer cannot open Meridian's information request.
    const cor = regulatoryRepository.getCorrespondence('COR-2026-012')!
    await expect(portalService.getInformationRequest(actor(viewer), cor.id)).resolves.toBeUndefined()
  })

  it('scopes directives, messages and documents to the portal context', async () => {
    const dirs = await portalService.listDirectives(actor(submitter))
    expect(dirs.map((d) => d.reference)).toContain('DIR-2026-002') // Northstar liquidity buffer
    expect(dirs.map((d) => d.reference)).not.toContain('DIR-2026-004') // Meridian AML
    const msgs = await portalService.listMessages(actor(submitter))
    expect(msgs.every((m) => m.institutionId === submitter.portal!.institutionId)).toBe(true)
    expect(msgs.some((m) => m.subject.includes('EXM-2026-024'))).toBe(true)
    const docs = await portalService.listDocuments(actor(admin))
    // Meridian: 5 seeded documents, 2 Restricted (exam report + CAP plan) withheld.
    expect(docs.suppressedRestrictedCount).toBe(2)
    expect(docs.documents.every((d) => d.confidentiality !== 'Restricted')).toBe(true)
  })
})

describe('no-leak projections (§11.4/§15)', () => {
  it('exposes findings only through their approved institution-facing description', async () => {
    const items = await portalService.listRemediation(actor(admin))
    const cap3 = items.find((c) => c.reference === 'CAP-2026-003')!
    expect(cap3.findingRef).toBe('FND-2026-101')
    expect(cap3.findingDescription).toBeTruthy()
    // Regulator-only analysis fields must not exist on the projection at all.
    const raw = JSON.stringify(cap3)
    expect(raw).not.toContain('fiveCs')
    expect(raw).not.toContain('severityRationale')
    expect(raw).not.toContain('approvalTrail')
  })

  it('never projects draft or in-review correspondence and internal enforcement states', async () => {
    // Crestline's COR-2026-005 is a Draft; Delta's COR-2026-008 is In Review —
    // neither institution's portal may see them (viewer = Crestline).
    const crestlineCor = await portalService.listCorrespondence(actor(viewer))
    expect(crestlineCor.map((c) => c.reference)).not.toContain('COR-2026-005')
    const dirs = await portalService.listDirectives(actor(admin))
    for (const d of dirs) {
      expect(['Issued', 'Acknowledged', 'Complied', 'Escalated', 'Closed']).toContain(d.status)
      expect(d).not.toHaveProperty('auditTrail')
      expect(d).not.toHaveProperty('monitoring')
    }
  })

  it('keeps internal risk scores out of the organisation profile', async () => {
    const profile = await portalService.getProfile(actor(admin))
    const raw = JSON.stringify(profile.organisation)
    expect(raw).not.toContain('riskRating')
    expect(raw).not.toContain('supervisoryRating')
    expect(raw).not.toContain('onWatchlist')
    expect(profile.organisation.code).toBe('MCB-001')
    expect(profile.signedInUser.role).toBe('Administrator')
    expect(profile.restrictedAreas.length).toBeGreaterThan(0)
  })
})

describe('simulated portal flows (§11.4/§15/§17.4)', () => {
  it('submits a return into the SHARED returns repository with demo labels', async () => {
    const a = actor(admin)
    const returns = await portalService.listReturns(a)
    const overdue = returns.find((r) => r.reference === 'SUB-2026-0141')!
    expect(overdue.actionable).toBe(true)
    const submitted = await portalService.submitReturn(a, overdue.id, {
      fileName: 'MPR-09-October-2026-final.xlsx',
      sizeKb: 512,
      certificationNote: 'Certified (demo).',
    })
    expect(submitted!.reviewStatus).toBe('Awaiting Review')
    expect(submitted!.version).toBe(overdue.version + 1)
    expect(submitted!.fileMetadata?.fileName).toBe('MPR-09-October-2026-final.xlsx')
    // The regulator side sees the same submission move.
    const shared = returnsRepository.getById(overdue.id)!
    expect(shared.status).toBe('Submitted')
    expect(shared.activity.some((e) => e.action === 'Submitted (demo)')).toBe(true)
  })

  it('mirrors an information-request response into the shared correspondence thread', async () => {
    const a = actor(admin)
    const reqs = await portalService.listInformationRequests(a)
    const target = reqs.find((r) => r.reference === 'COR-2026-012')!
    const updated = await portalService.respondToInformationRequest(a, target.id, {
      text: 'Validation pack enclosed.',
      fileName: 'validation-pack.pdf',
      sizeKb: 220,
    })
    expect(updated!.status).toBe('Responded (demo)')
    expect(updated!.responses.at(-1)!.submissionLabel).toBe('Submitted (demo)')
    expect(updated!.responses.at(-1)!.attachments[0].storageNote).toContain('Simulated upload (demo)')
    const cor = regulatoryRepository.getCorrespondence('COR-2026-012')!
    expect(cor.thread.some((t) => t.action === 'Institution response submitted (demo)')).toBe(true)
  })

  it('records remediation updates, shared evidence and pending extensions', async () => {
    const a = actor(admin)
    const items = await portalService.listRemediation(a)
    const cap3 = items.find((c) => c.reference === 'CAP-2026-003')!

    const updated = await portalService.submitRemediationUpdate(a, cap3.id, { text: 'Final rule packs deployed.', progressPct: 95 })
    expect(updated!.progressPct).toBe(95)
    expect(remediationRepository.getById(cap3.id)!.progressPct).toBe(95)

    const withEvidence = await portalService.uploadRemediationEvidence(a, cap3.id, { fileName: 'independent-validation.pdf', sizeKb: 310 })
    expect(withEvidence!.evidence.some((e) => e.fileName === 'independent-validation.pdf')).toBe(true)
    // One story: the upload created a REAL evidence record pending review.
    const sharedEvidence = evidenceRepository.byInstitution(admin.portal!.institutionId)
    expect(sharedEvidence.some((e) => e.fileName === 'independent-validation.pdf' && e.reviewStatus === 'Pending Review')).toBe(true)

    const extended = await portalService.requestRemediationExtension(a, cap3.id, { newDueDate: '2027-01-31', reason: 'Vendor dependency (demo).' })
    expect(extended!.extensionRequests.at(-1)!.status).toBe('Pending')
    expect(remediationRepository.getById(cap3.id)!.extensionRequests.at(-1)!.status).toBe('Pending')
  })

  it('acknowledges a directive as a formal acceptance on the shared record', async () => {
    const a = actor(admin)
    const dirs = await portalService.listDirectives(a)
    const dir4 = dirs.find((d) => d.reference === 'DIR-2026-004')!
    expect(dir4.status).toBe('Issued')
    const acked = await portalService.acknowledgeDirective(a, dir4.id)
    expect(acked!.status).toBe('Acknowledged')
    expect(acked!.acknowledgement?.label).toBe('Acknowledged (demo)')
    const shared = enforcementRepository.getDirective('DIR-2026-004')!
    expect(shared.status).toBe('Acknowledged')
    expect(shared.responses.at(-1)!.responseText).toContain('acknowledged via the institution portal')
  })

  it('sends demo messages with the permanent Sent (demo) label and manages read state', async () => {
    const a = actor(admin)
    const sent = await portalService.sendMessage(a, {
      subject: 'Milestone schedule confirmation',
      body: 'Confirming the revised schedule (demo).',
      topic: 'Financial Crime Compliance Unit',
      relatedRefs: ['CAP-2026-003'],
    })
    expect(sent.transmissionLabel).toBe('Sent (demo)')
    expect(sent.direction).toBe('outgoing')
    const before = (await portalService.listMessages(a)).filter((m) => !m.read).length
    await portalService.markAllMessagesRead(a)
    const after = (await portalService.listMessages(a)).filter((m) => !m.read).length
    expect(before).toBeGreaterThan(0)
    expect(after).toBe(0)
  })

  it('simulates document uploads into the shared institution register', async () => {
    const a = actor(admin)
    const page = await portalService.uploadDocument(a, { fileName: 'board-approval-pack.pdf', category: 'Governance', sizeKb: 128 })
    expect(page.documents.some((d) => d.title === 'board-approval-pack.pdf')).toBe(true)
    const shared = institutionRepository.documents(admin.portal!.institutionId)
    expect(shared.some((d) => d.title === 'board-approval-pack.pdf')).toBe(true)
  })

  it('saves portal preferences session-only', async () => {
    const a = actor(admin)
    const saved = await portalService.savePreferences(a, { notificationEmail: 'new@meridianbank.demo', returnReminderDays: 7 })
    expect(saved.notificationEmail).toBe('new@meridianbank.demo')
    const profile = await portalService.getProfile(a)
    expect(profile.preferences.returnReminderDays).toBe(7)
  })
})

describe('demo data reset (§17.4)', () => {
  it('restores every portal mutation to the seeded state', async () => {
    const a = actor(admin)
    const reqs = await portalService.listInformationRequests(a)
    await portalService.respondToInformationRequest(a, reqs.find((r) => r.reference === 'COR-2026-012')!.id, { text: 'temp' })
    await portalService.sendMessage(a, { subject: 'temp', body: 'temp', topic: 'Off-Site Surveillance', relatedRefs: [] })
    await portalService.addOrganisationUser(a, { fullName: 'Temp User', email: 't@meridianbank.demo', jobTitle: 'Temp', role: 'Viewer' })
    await portalService.savePreferences(a, { notificationEmail: 'temp@meridianbank.demo' })
    await portalService.acknowledgeDirective(a, (await portalService.listDirectives(a)).find((d) => d.reference === 'DIR-2026-004')!.id)

    resetAllDemoData()

    const reqsAfter = await portalService.listInformationRequests(a)
    expect(reqsAfter.find((r) => r.reference === 'COR-2026-012')!.status).toBe('Response Required')
    const msgs = await portalService.listMessages(a)
    expect(msgs.some((m) => m.subject === 'temp')).toBe(false)
    expect(msgs.filter((m) => !m.read).length).toBe(2) // seeded unread state restored
    const users = await portalService.listOrganisationUsers(a)
    expect(users.some((u) => u.fullName === 'Temp User')).toBe(false)
    const prefs = await portalService.getProfile(a)
    expect(prefs.preferences.notificationEmail).toBe('regulatory.reporting@meridianbank.demo')
    const dirs = await portalService.listDirectives(a)
    expect(dirs.find((d) => d.reference === 'DIR-2026-004')!.status).toBe('Issued')
  })
})
