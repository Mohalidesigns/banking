import { useCallback, useMemo, useState } from 'react'
import { useLoadEffect } from '@/hooks/useLoadEffect'
import { ArrowRight, GitBranch, Plus, Workflow as WorkflowIcon } from 'lucide-react'
import { LoadingSkeleton } from '@/components/feedback/States'
import { toast } from '@/components/feedback/toastStore'
import { Select, TextInput } from '@/components/forms/FormControls'
import { StatusBadge } from '@/components/ui/Badges'
import { Button } from '@/components/ui/Button'
import { Card, CardBody, CardHeader } from '@/components/ui/Card'
import { Modal } from '@/components/ui/Modal'
import { PageHeader } from '@/components/ui/PageHeader'
import { AdminHonestyFooter, AdminPill, PermissionNote } from '@/features/admin/panels'
import { can } from '@/config/roles'
import { useActor } from '@/hooks/useActor'
import { adminService } from '@/services/registry'
import { DemoPermissionError } from '@/services/contracts/errors'
import { isInstitutionRole } from '@/types/auth'
import type { WorkflowDefinition, WorkflowState } from '@/types/admin'
import { cx } from '@/utils/cx'

/**
 * Workflow Configuration (Spec §14.6). A visual workflow designer over the
 * seven prebuilt demo workflows (examination approval, finding review,
 * supervisory report approval, regulatory return review, enforcement
 * approval, corrective action closure, user access request): trigger,
 * states, transition arrows, role/permission required, approval levels,
 * escalation rule, SLA, notification event and active/version status.
 * Adding states, editing transitions and previewing the route are
 * session-only (configure-workflows); actual workflow execution is
 * simulated — these definitions describe the flows the demo modules
 * already enact through the §19 gating.
 */

const KIND_STYLES: Record<WorkflowState['kind'], string> = {
  start: 'border-success/50 bg-tint-green text-success',
  task: 'border-line bg-page text-ink',
  approval: 'border-primary/40 bg-tint-blue text-primary',
  end: 'border-purple/40 bg-tint-purple text-purple',
}

export function WorkflowsPage() {
  const actor = useActor()
  const canConfigure = can(actor.actorRole, 'configure-workflows')
  const institutionActor = isInstitutionRole(actor.actorRole)

  const [workflows, setWorkflows] = useState<WorkflowDefinition[] | null>(null)
  const [activeId, setActiveId] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [stateModal, setStateModal] = useState(false)
  const [newState, setNewState] = useState({ label: '', kind: 'task' as WorkflowState['kind'] })
  const [transitionModal, setTransitionModal] = useState(false)
  const [newTransition, setNewTransition] = useState({ from: '', to: '', label: '' })

  const load = useCallback(async () => {
    const list = await adminService.listWorkflows()
    setWorkflows(list)
    setActiveId((prev) => prev ?? list[0]?.id ?? null)
  }, [])

  useLoadEffect(load)

  const active = useMemo(() => workflows?.find((w) => w.id === activeId) ?? null, [workflows, activeId])

  const stateById = useMemo(() => new Map((active?.states ?? []).map((s) => [s.id, s])), [active])

  /** Happy-path preview: walk forward transitions from the start state. */
  const routePreview = useMemo(() => {
    if (!active) return []
    const start = active.states.find((s) => s.kind === 'start') ?? active.states[0]
    const path: WorkflowState[] = [start]
    let current = start
    const seen = new Set([start.id])
    for (let guard = 0; guard < active.states.length; guard += 1) {
      const next = active.transitions.find((t) => t.from === current.id && !seen.has(t.to))
      if (!next) break
      const nextState = stateById.get(next.to)
      if (!nextState) break
      path.push(nextState)
      seen.add(nextState.id)
      current = nextState
      if (nextState.kind === 'end') break
    }
    return path
  }, [active, stateById])

  const runAction = async (label: string, fn: () => Promise<unknown>) => {
    setBusy(true)
    try {
      await fn()
      await load()
      setBusy(false)
      toast.success('Saved in prototype session', `${label} — session-only demo change (§17.4). Workflow execution remains simulated.`)
    } catch (err) {
      setBusy(false)
      if (err instanceof DemoPermissionError) toast.error('Demo permission denied', err.message)
      else toast.error('Demo action failed', err instanceof Error ? err.message : 'prototype error')
    }
  }

  if (institutionActor) {
    return (
      <div>
        <PageHeader title="Workflow Configuration" subtitle="Regulator-only administration screen (Spec §14.6)" />
        <PermissionNote action="configure-workflows" hint="Institution portal roles are refused workflow configuration in the prototype (§19)." />
      </div>
    )
  }

  return (
    <div>
      <PageHeader
        title="Workflow Configuration"
        subtitle={
          <span className="flex flex-wrap items-center gap-x-2">
            <span>Visual designer over the seven prebuilt demo workflows — execution is simulated (§14.6)</span>
            <AdminPill />
          </span>
        }
      />

      {workflows === null ? (
        <LoadingSkeleton rows={8} className="rounded-xl border border-line bg-card" />
      ) : (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-[300px_minmax(0,1fr)]">
          {/* Workflow list */}
          <div className="space-y-2">
            {workflows.map((w) => (
              <button
                key={w.id}
                type="button"
                onClick={() => setActiveId(w.id)}
                aria-current={w.id === activeId}
                className={cx(
                  'w-full cursor-pointer rounded-xl border p-3.5 text-left shadow-card transition-colors',
                  w.id === activeId ? 'border-primary bg-tint-blue' : 'border-line bg-card hover:bg-page',
                )}
              >
                <p className="flex items-center gap-2 text-xs font-semibold text-ink">
                  <WorkflowIcon className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
                  {w.name}
                </p>
                <p className="mt-1 text-[10px] text-ink-secondary">{w.module} · v{w.version}</p>
                <div className="mt-1.5 flex items-center gap-1.5">
                  <StatusBadge status={w.active ? 'Active' : 'Inactive'} tone={w.active ? 'active' : 'draft'} />
                  {w.modified && <AdminPill label="Modified (demo)" />}
                </div>
              </button>
            ))}
          </div>

          {/* Designer */}
          {active && (
            <div className="space-y-4">
              <Card>
                <CardHeader
                  title={active.name}
                  subtitle={`${active.module} · trigger: ${active.trigger}`}
                  action={
                    <div className="flex items-center gap-2">
                      <StatusBadge status={active.active ? 'Active' : 'Inactive'} tone={active.active ? 'active' : 'draft'} />
                      {canConfigure && (
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={busy}
                          onClick={() => void runAction(`Workflow ${active.active ? 'deactivated' : 'activated'}`, () => adminService.toggleWorkflowActive(active.id, actor))}
                        >
                          {active.active ? 'Deactivate' : 'Activate'}
                        </Button>
                      )}
                    </div>
                  }
                />
                <CardBody className="space-y-5">
                  {/* Visual state flow */}
                  <section aria-label="Workflow states">
                    <div className="mb-2 flex items-center justify-between">
                      <h4 className="text-xs font-semibold text-ink">States & transition arrows</h4>
                      {canConfigure && (
                        <div className="flex gap-1.5">
                          <Button variant="ghost" size="sm" iconLeft={<Plus className="h-3.5 w-3.5" />} onClick={() => { setNewState({ label: '', kind: 'task' }); setStateModal(true) }}>
                            Add state
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            iconLeft={<GitBranch className="h-3.5 w-3.5" />}
                            onClick={() => {
                              setNewTransition({ from: active.states[0]?.id ?? '', to: active.states[1]?.id ?? '', label: '' })
                              setTransitionModal(true)
                            }}
                          >
                            Add transition
                          </Button>
                        </div>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-2 overflow-x-auto rounded-lg bg-page p-4">
                      {active.states.map((s, i) => (
                        <span key={s.id} className="flex items-center gap-2">
                          {i > 0 && <ArrowRight className="h-4 w-4 shrink-0 text-ink-tertiary" aria-hidden="true" />}
                          <span
                            className={cx('rounded-lg border px-3 py-2 text-center', KIND_STYLES[s.kind])}
                            title={`${s.kind} state · id ${s.id}${s.slaHours ? ` · SLA ${s.slaHours}h` : ''}`}
                          >
                            <span className="block text-[11px] font-semibold">{s.label}</span>
                            <span className="block font-mono text-[9px] opacity-70">{s.id}</span>
                            {s.requiredAction && <span className="mt-0.5 block text-[9px] font-semibold">requires {s.requiredAction}</span>}
                          </span>
                        </span>
                      ))}
                    </div>
                    <p className="mt-2 text-[10px] text-ink-tertiary">
                      State order shows the definition sequence; arrows below list every configured transition
                      including return/reject paths.
                    </p>
                  </section>

                  {/* Route preview */}
                  <section aria-label="Route preview">
                    <h4 className="mb-1.5 text-xs font-semibold text-ink">Route preview (happy path)</h4>
                    <p className="flex flex-wrap items-center gap-1.5 rounded-lg border border-line bg-card p-3 text-[11px]">
                      {routePreview.map((s, i) => (
                        <span key={s.id} className="flex items-center gap-1.5">
                          {i > 0 && <ArrowRight className="h-3 w-3 text-accent-dark" aria-hidden="true" />}
                          <span className="rounded-full bg-tint-blue px-2 py-0.5 font-semibold text-primary">{s.label}</span>
                        </span>
                      ))}
                    </p>
                  </section>

                  {/* Transitions */}
                  <section aria-label="Transitions">
                    <h4 className="mb-1.5 text-xs font-semibold text-ink">
                      Transitions ({active.transitions.length}) — role/permission, approval level & notification event
                    </h4>
                    <div className="overflow-x-auto rounded-lg border border-line">
                      <table className="w-full min-w-[640px] text-left text-xs">
                        <thead>
                          <tr className="border-b border-line bg-page text-[10px] uppercase tracking-wide text-ink-tertiary">
                            <th className="px-3 py-2 font-semibold">From → To</th>
                            <th className="px-3 py-2 font-semibold">Transition</th>
                            <th className="px-3 py-2 font-semibold">Permission required</th>
                            <th className="px-3 py-2 font-semibold">Approval level</th>
                            <th className="px-3 py-2 font-semibold">Notification</th>
                          </tr>
                        </thead>
                        <tbody>
                          {active.transitions.map((t) => (
                            <tr key={t.id} className="border-b border-line-light">
                              <td className="px-3 py-2 font-mono text-[10px] text-ink-secondary">
                                {stateById.get(t.from)?.label ?? t.from} → {stateById.get(t.to)?.label ?? t.to}
                              </td>
                              <td className="px-3 py-2 text-ink">{t.label}</td>
                              <td className="px-3 py-2">
                                {t.requiredAction ? (
                                  <span className="rounded bg-page px-1.5 py-0.5 font-mono text-[9px] text-ink-secondary">{t.requiredAction}</span>
                                ) : (
                                  <span className="text-ink-tertiary">—</span>
                                )}
                              </td>
                              <td className="px-3 py-2 text-ink-secondary">{t.approvalLevel ? `Level ${t.approvalLevel}` : '—'}</td>
                              <td className="px-3 py-2 text-ink-secondary">{t.notificationEvent ?? '—'}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </section>

                  <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                    <div className="rounded-lg bg-page p-3">
                      <p className="text-[10px] font-semibold uppercase tracking-wide text-ink-tertiary">Escalation rule</p>
                      <p className="mt-1 text-[11px] leading-relaxed text-ink-secondary">{active.escalationRule}</p>
                    </div>
                    <div className="rounded-lg bg-page p-3">
                      <p className="text-[10px] font-semibold uppercase tracking-wide text-ink-tertiary">SLA</p>
                      <p className="mt-1 text-[11px] text-ink-secondary">{active.slaHours}h before escalation</p>
                    </div>
                    <div className="rounded-lg bg-page p-3">
                      <p className="text-[10px] font-semibold uppercase tracking-wide text-ink-tertiary">Notification event</p>
                      <p className="mt-1 text-[11px] text-ink-secondary">{active.notificationEvent}</p>
                    </div>
                  </div>

                  {!canConfigure && (
                    <p className="rounded-lg bg-page p-3 text-[11px] text-ink-secondary">
                      Read-only view — editing workflow definitions requires the configure-workflows demo permission
                      (System Administrator, §14.3).
                    </p>
                  )}
                </CardBody>
              </Card>
            </div>
          )}
        </div>
      )}

      <AdminHonestyFooter>
        Workflow definitions are a configuration prototype: the flows your demo roles actually experience are gated
        live by the §19 matrix, and “running” a workflow here is simulated — no case, report or account is really
        moved (Spec §14.6, §17.4).
      </AdminHonestyFooter>

      {/* Add state modal */}
      <Modal
        open={stateModal}
        onClose={() => setStateModal(false)}
        size="sm"
        title="Add state (demo)"
        description="Session-only change to the workflow definition (§17.4)."
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setStateModal(false)}>Cancel</Button>
            <Button
              variant="primary"
              loading={busy}
              disabled={!newState.label.trim() || !active}
              onClick={() =>
                active &&
                void runAction(`State “${newState.label}” added to ${active.name}`, () =>
                  adminService.addWorkflowState(active.id, newState.label.trim(), newState.kind, actor),
                ).then(() => setStateModal(false))
              }
            >
              Add state
            </Button>
          </div>
        }
      >
        <div className="space-y-3">
          <TextInput label="State label" required value={newState.label} onChange={(e) => setNewState((s) => ({ ...s, label: e.target.value }))} />
          <Select
            label="State kind"
            options={[
              { value: 'task', label: 'Task' },
              { value: 'approval', label: 'Approval' },
              { value: 'start', label: 'Start' },
              { value: 'end', label: 'End' },
            ]}
            value={newState.kind}
            onChange={(e) => setNewState((s) => ({ ...s, kind: e.target.value as WorkflowState['kind'] }))}
          />
        </div>
      </Modal>

      {/* Add transition modal */}
      <Modal
        open={transitionModal}
        onClose={() => setTransitionModal(false)}
        size="sm"
        title="Add transition (demo)"
        description="Session-only change to the workflow definition (§17.4)."
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setTransitionModal(false)}>Cancel</Button>
            <Button
              variant="primary"
              loading={busy}
              disabled={!newTransition.label.trim() || !newTransition.from || !newTransition.to || !active}
              onClick={() =>
                active &&
                void runAction(`Transition “${newTransition.label}” added to ${active.name}`, () =>
                  adminService.addWorkflowTransition(
                    active.id,
                    { from: newTransition.from, to: newTransition.to, label: newTransition.label.trim() },
                    actor,
                  ),
                ).then(() => setTransitionModal(false))
              }
            >
              Add transition
            </Button>
          </div>
        }
      >
        {active && (
          <div className="space-y-3">
            <Select
              label="From state"
              options={active.states.map((s) => ({ value: s.id, label: `${s.label} (${s.id})` }))}
              value={newTransition.from}
              onChange={(e) => setNewTransition((t) => ({ ...t, from: e.target.value }))}
            />
            <Select
              label="To state"
              options={active.states.map((s) => ({ value: s.id, label: `${s.label} (${s.id})` }))}
              value={newTransition.to}
              onChange={(e) => setNewTransition((t) => ({ ...t, to: e.target.value }))}
            />
            <TextInput
              label="Transition label"
              required
              value={newTransition.label}
              onChange={(e) => setNewTransition((t) => ({ ...t, label: e.target.value }))}
            />
          </div>
        )}
      </Modal>
    </div>
  )
}
