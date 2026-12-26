import { useCallback, useState, type ReactNode } from 'react'
import { useLoadEffect } from '@/hooks/useLoadEffect'
import { Globe, MapPin, Pencil } from 'lucide-react'
import { LoadingSkeleton } from '@/components/feedback/States'
import { toast } from '@/components/feedback/toastStore'
import { Select, TextInput } from '@/components/forms/FormControls'
import { StatusBadge } from '@/components/ui/Badges'
import { Button } from '@/components/ui/Button'
import { Card, CardBody, CardHeader } from '@/components/ui/Card'
import { Drawer } from '@/components/ui/Drawer'
import { PageHeader } from '@/components/ui/PageHeader'
import { AdminHonestyFooter, AdminPill, PermissionNote } from '@/features/admin/panels'
import { can } from '@/config/roles'
import { useActor } from '@/hooks/useActor'
import { adminService } from '@/services/registry'
import { DemoPermissionError } from '@/services/contracts/errors'
import { isInstitutionRole } from '@/types/auth'
import type { JurisdictionConfig } from '@/types/admin'

/**
 * Jurisdiction Configuration (Spec §14.7). The three fictional demo
 * jurisdictions (MBA / NSPA / UFC) with country, regulator, currency, time
 * zone, institution categories, applicable frameworks, rating methodology,
 * return definitions, date/number formats, data residency and status.
 * Detail + edit drawer; edits are session-only (configure-jurisdictions).
 */
export function JurisdictionsPage() {
  const actor = useActor()
  const canConfigure = can(actor.actorRole, 'configure-jurisdictions')
  const institutionActor = isInstitutionRole(actor.actorRole)

  const [jurisdictions, setJurisdictions] = useState<JurisdictionConfig[] | null>(null)
  const [activeId, setActiveId] = useState<string | null>(null)
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState<JurisdictionConfig | null>(null)
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    const list = await adminService.listJurisdictions()
    setJurisdictions(list)
  }, [])

  useLoadEffect(load)

  const active = jurisdictions?.find((j) => j.id === activeId) ?? null

  const openDetail = (j: JurisdictionConfig) => {
    setActiveId(j.id)
    setEditing(false)
    setDraft(null)
  }

  const openEdit = (j: JurisdictionConfig) => {
    setDraft({ ...j, institutionCategoryNames: [...j.institutionCategoryNames], applicableFrameworks: [...j.applicableFrameworks], returnDefinitions: [...j.returnDefinitions] })
    setEditing(true)
  }

  const save = async () => {
    if (!draft) return
    setBusy(true)
    try {
      await adminService.saveJurisdiction(draft.id, draft, actor)
      await load()
      setBusy(false)
      setEditing(false)
      toast.success('Saved in prototype session', `${draft.code} jurisdiction configuration updated — session-only (§17.4).`)
    } catch (err) {
      setBusy(false)
      if (err instanceof DemoPermissionError) toast.error('Demo permission denied', err.message)
      else toast.error('Demo action failed', err instanceof Error ? err.message : 'prototype error')
    }
  }

  if (institutionActor) {
    return (
      <div>
        <PageHeader title="Jurisdiction Configuration" subtitle="Regulator-only administration screen (Spec §14.7)" />
        <PermissionNote action="configure-jurisdictions" />
      </div>
    )
  }

  const setList = (key: 'institutionCategoryNames' | 'applicableFrameworks' | 'returnDefinitions', text: string) =>
    setDraft((d) => (d ? { ...d, [key]: text.split(',').map((s) => s.trim()).filter(Boolean) } : d))

  return (
    <div>
      <PageHeader
        title="Jurisdiction Configuration"
        subtitle={
          <span className="flex flex-wrap items-center gap-x-2">
            <span>Supervisory jurisdictions of the demo authority — all fictional (§17.5)</span>
            <AdminPill />
          </span>
        }
      />

      {jurisdictions === null ? (
        <LoadingSkeleton rows={6} className="rounded-xl border border-line bg-card" />
      ) : (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
          {jurisdictions.map((j) => (
            <Card key={j.id} hoverable className="cursor-pointer" onClick={() => openDetail(j)} role="button" tabIndex={0}>
              <CardHeader
                title={
                  <span className="flex items-center gap-2">
                    <Globe className="h-4 w-4 text-primary" aria-hidden="true" />
                    {j.code} — {j.regulator}
                  </span>
                }
                subtitle={j.country}
                action={<StatusBadge status={j.status} tone={j.status === 'Active' ? 'active' : 'planning'} />}
              />
              <CardBody>
                <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-xs">
                  <Field term="Currency" value={j.currency} />
                  <Field term="Time zone" value={j.timezone} />
                  <Field term="Categories" value={`${j.institutionCategoryNames.length} configured`} />
                  <Field term="Frameworks" value={`${j.applicableFrameworks.length} applicable`} />
                  <Field term="Rating methodology" value={j.ratingMethodology} />
                  <Field term="Data residency" value={j.dataResidency} />
                </dl>
                <p className="mt-3 text-[11px] font-semibold text-primary">
                  View detail & edit →
                </p>
              </CardBody>
            </Card>
          ))}
        </div>
      )}

      <AdminHonestyFooter>
        Jurisdictions are fictional demo configurations (Meridia / Northstar / Unity, §17.5). Edits persist only for
        the prototype session and reset via Command Centre → Refresh demo data (§17.4).
      </AdminHonestyFooter>

      <Drawer
        open={Boolean(active)}
        onClose={() => { setActiveId(null); setEditing(false) }}
        title={active ? `${active.code} — jurisdiction detail` : ''}
        width="560px"
        footer={
          active && canConfigure && !editing ? (
            <Button variant="outline" iconLeft={<Pencil className="h-3.5 w-3.5" />} onClick={() => openEdit(active)}>
              Edit configuration (demo)
            </Button>
          ) : editing ? (
            <div className="flex justify-end gap-2">
              <Button variant="ghost" onClick={() => setEditing(false)}>Cancel</Button>
              <Button variant="primary" loading={busy} onClick={() => void save()}>Save (session-only)</Button>
            </div>
          ) : undefined
        }
      >
        {active && !editing && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status={active.status} tone={active.status === 'Active' ? 'active' : 'planning'} />
              <span className="rounded-full bg-page px-2 py-0.5 text-[10px] font-semibold text-ink-secondary">
                <MapPin className="mr-1 inline h-3 w-3" aria-hidden="true" />
                {active.country}
              </span>
              <AdminPill label="Fictional jurisdiction" />
            </div>
            <Section title="Regulator & locale">
              <Field term="Regulator" value={active.regulator} />
              <Field term="Currency" value={active.currency} />
              <Field term="Time zone" value={active.timezone} />
              <Field term="Date format" value={active.dateFormat} />
              <Field term="Number format" value={active.numberFormat} />
            </Section>
            <Section title="Institution categories">
              <Chips items={active.institutionCategoryNames} />
            </Section>
            <Section title="Applicable frameworks">
              <Chips items={active.applicableFrameworks} tone="purple" />
            </Section>
            <Section title="Rating methodology">
              <p className="text-xs text-ink-secondary">{active.ratingMethodology}</p>
            </Section>
            <Section title="Return definitions">
              <Chips items={active.returnDefinitions} tone="blue" />
            </Section>
            <Section title="Data residency">
              <p className="text-xs text-ink-secondary">{active.dataResidency}</p>
            </Section>
            {!canConfigure && (
              <p className="rounded-lg bg-page p-3 text-[11px] text-ink-secondary">
                Read-only view — editing jurisdiction configuration requires the configure-jurisdictions demo
                permission (System Administrator, §14.3).
              </p>
            )}
          </div>
        )}
        {active && editing && draft && (
          <div className="space-y-4">
            <p className="rounded-lg border border-accent/40 bg-accent/10 p-3 text-[11px] text-ink-secondary">
              Editing the demo configuration — changes are session-only and never affect a real jurisdiction (§17.4).
            </p>
            <TextInput label="Country" value={draft.country} onChange={(e) => setDraft({ ...draft, country: e.target.value })} />
            <TextInput label="Regulator" value={draft.regulator} onChange={(e) => setDraft({ ...draft, regulator: e.target.value })} />
            <div className="grid grid-cols-2 gap-3">
              <TextInput label="Currency" value={draft.currency} onChange={(e) => setDraft({ ...draft, currency: e.target.value })} />
              <TextInput label="Time zone" value={draft.timezone} onChange={(e) => setDraft({ ...draft, timezone: e.target.value })} />
              <TextInput label="Date format" value={draft.dateFormat} onChange={(e) => setDraft({ ...draft, dateFormat: e.target.value })} />
              <TextInput label="Number format" value={draft.numberFormat} onChange={(e) => setDraft({ ...draft, numberFormat: e.target.value })} />
            </div>
            <TextInput label="Institution categories" help="Comma-separated" value={draft.institutionCategoryNames.join(', ')} onChange={(e) => setList('institutionCategoryNames', e.target.value)} />
            <TextInput label="Applicable frameworks" help="Comma-separated" value={draft.applicableFrameworks.join(', ')} onChange={(e) => setList('applicableFrameworks', e.target.value)} />
            <TextInput label="Return definitions" help="Comma-separated" value={draft.returnDefinitions.join(', ')} onChange={(e) => setList('returnDefinitions', e.target.value)} />
            <TextInput label="Rating methodology" value={draft.ratingMethodology} onChange={(e) => setDraft({ ...draft, ratingMethodology: e.target.value })} />
            <TextInput label="Data residency" value={draft.dataResidency} onChange={(e) => setDraft({ ...draft, dataResidency: e.target.value })} />
            <Select
              label="Status"
              options={['Active', 'Suspended', 'Configuring'].map((s) => ({ value: s, label: s }))}
              value={draft.status}
              onChange={(e) => setDraft({ ...draft, status: e.target.value as JurisdictionConfig['status'] })}
            />
          </div>
        )}
      </Drawer>
    </div>
  )
}

function Field({ term, value }: { term: string; value: string }) {
  return (
    <div>
      <dt className="text-[10px] uppercase tracking-wide text-ink-tertiary">{term}</dt>
      <dd className="mt-0.5 text-xs text-ink">{value}</dd>
    </div>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h4 className="mb-1.5 text-xs font-semibold text-ink">{title}</h4>
      {children}
    </section>
  )
}

function Chips({ items, tone = 'gray' }: { items: string[]; tone?: 'gray' | 'blue' | 'purple' }) {
  const styles = {
    gray: 'bg-page text-ink-secondary',
    blue: 'bg-tint-blue text-primary',
    purple: 'bg-tint-purple text-purple',
  } as const
  return (
    <div className="flex flex-wrap gap-1.5">
      {items.map((i) => (
        <span key={i} className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${styles[tone]}`}>
          {i}
        </span>
      ))}
    </div>
  )
}
