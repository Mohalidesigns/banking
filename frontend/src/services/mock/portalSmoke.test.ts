import { describe, it, expect, beforeEach } from 'vitest'
import { portalService } from '@/services/mock/MockPortalService'
import { resetAllDemoData } from '@/mocks/repositories/demoDataReset'
import { DemoPermissionError } from '@/services/contracts/errors'
import { DEMO_USERS } from '@/mocks/fixtures/identity.fixture'
import type { PortalActorContext } from '@/types/portal'
import type { DemoRole } from '@/types/auth'

const admin = DEMO_USERS.find((u) => u.role === 'institution-administrator')!
const viewer = DEMO_USERS.find((u) => u.role === 'institution-viewer')!

const actorFor = (u: (typeof DEMO_USERS)[number]): PortalActorContext => ({
  actorId: u.id,
  actorName: u.fullName,
  actorRole: u.role as DemoRole,
  portal: u.portal!,
})

describe('portal service smoke', () => {
  beforeEach(() => resetAllDemoData())

  it('projects the Meridian dashboard from the shared repositories', async () => {
    const dash = await portalService.dashboard(actorFor(admin))
    expect(dash.kpis.returnsDue + dash.kpis.returnsSubmitted).toBeGreaterThan(0)
    expect(dash.outstandingRequests.some((r) => r.reference === 'COR-2026-012')).toBe(true)
    expect(dash.remediationProgress.some((c) => c.reference === 'CAP-2026-003')).toBe(true)
  })

  it('scopes information requests to the signed-in institution only', async () => {
    const meridian = await portalService.listInformationRequests(actorFor(admin))
    expect(meridian.map((r) => r.reference).sort()).toEqual(['COR-2026-001', 'COR-2026-012'])
    const crestline = await portalService.listInformationRequests(actorFor(viewer))
    expect(crestline).toHaveLength(0)
  })

  it('responds to a request (admin) and refuses the viewer', async () => {
    const reqs = await portalService.listInformationRequests(actorFor(admin))
    const target = reqs.find((r) => r.reference === 'COR-2026-012')!
    const updated = await portalService.respondToInformationRequest(actorFor(admin), target.id, {
      text: 'Validation pack attached.',
      fileName: 'validation-pack.pdf',
      sizeKb: 220,
    })
    expect(updated!.status).toBe('Responded (demo)')
    expect(updated!.responses.at(-1)!.submissionLabel).toBe('Submitted (demo)')
    const crestlineActor = actorFor(viewer)
    await expect(
      portalService.respondToInformationRequest(crestlineActor, target.id, { text: 'x' }),
    ).rejects.toBeInstanceOf(DemoPermissionError)
  })

  it('refuses regulator roles entirely', async () => {
    const regulator: PortalActorContext = {
      actorId: 'x',
      actorName: 'Regulator',
      actorRole: 'examiner',
      portal: admin.portal!,
    }
    await expect(portalService.dashboard(regulator)).rejects.toBeInstanceOf(DemoPermissionError)
  })

  it('never projects another institution\'s return by id', async () => {
    const returns = await portalService.listReturns(actorFor(admin))
    expect(returns.length).toBeGreaterThan(0)
    const viewerScoped = await portalService.getReturn(actorFor(viewer), returns[0].id)
    expect(viewerScoped).toBeUndefined()
  })

  it('submits a return with the demo labels', async () => {
    const returns = await portalService.listReturns(actorFor(admin))
    const actionable = returns.find((r) => r.actionable)!
    const before = actionable.version
    const submitted = await portalService.submitReturn(actorFor(admin), actionable.id, {
      fileName: 'MPR-09-October-2026.xlsx',
      sizeKb: 480,
      certificationNote: 'Certified for submission (demo).',
    })
    expect(submitted!.version).toBe(before + 1)
    expect(submitted!.reviewStatus).toBe('Awaiting Review')
    expect(submitted!.activity.some((a) => a.action === 'Submitted (demo)')).toBe(true)
  })

  it('uploads remediation evidence into the SHARED evidence repository', async () => {
    const items = await portalService.listRemediation(actorFor(admin))
    const cap = items.find((c) => c.reference === 'CAP-2026-003')!
    const updated = await portalService.uploadRemediationEvidence(actorFor(admin), cap.id, {
      fileName: 'rule-pack-validation.pdf',
      sizeKb: 310,
    })
    expect(updated!.evidence.some((e) => e.fileName === 'rule-pack-validation.pdf')).toBe(true)
    expect(updated!.evidence[0].storageNote).toContain('Simulated upload (demo)')
  })

  it('resets portal session state', async () => {
    const reqs = await portalService.listInformationRequests(actorFor(admin))
    const target = reqs.find((r) => r.reference === 'COR-2026-012')!
    await portalService.respondToInformationRequest(actorFor(admin), target.id, { text: 'temp' })
    resetAllDemoData()
    const after = await portalService.listInformationRequests(actorFor(admin))
    expect(after.find((r) => r.reference === 'COR-2026-012')!.status).toBe('Response Required')
  })
})
