import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import { Building2, Contact, Plus, Users } from 'lucide-react'
import { LoadingSkeleton } from '@/components/feedback/States'
import { toast } from '@/components/feedback/toastStore'
import { Checkbox, Select, TextInput } from '@/components/forms/FormControls'
import { Button } from '@/components/ui/Button'
import { Card, CardBody, CardHeader } from '@/components/ui/Card'
import { Modal } from '@/components/ui/Modal'
import { PageHeader } from '@/components/ui/PageHeader'
import { ProgressBar } from '@/components/ui/Progress'
import { StatCard } from '@/components/ui/StatCard'
import { AdminHonestyFooter, AdminPill, PermissionNote } from '@/features/admin/panels'
import { can } from '@/config/roles'
import { useActor } from '@/hooks/useActor'
import { adminService } from '@/services/mock/MockAdminService'
import { institutionService } from '@/services/mock/MockInstitutionService'
import { DemoPermissionError } from '@/services/contracts/errors'
import { isInstitutionRole } from '@/types/auth'
import type { DepartmentRecord, SaveTeamInput, TeamRecord } from '@/types/admin'
import { cx } from '@/utils/cx'

/**
 * Teams & Departments (Spec §14.5). Department register and supervisory-team
 * cards over the SAME `SUPERVISORY_TEAMS` that own the institution
 * portfolios in the shared fixtures: team lead, members, specialist
 * capabilities, portfolio institutions (live deep links), active
 * examinations and workload distribution. Create/edit team, add/remove
 * members and assign portfolios are session-only (manage-teams).
 */

const STAFF_POOL = [
  'Amara Osei', 'Tunde Bakare', 'Lerato Mokoena', 'Daniel Adeyemi', 'Chuka Eze',
  'Nkechi Balogun', 'Peter Okonjo', 'Fatima Bello', 'Aisha Yusuf', 'Kwame Mensah',
  'Hauwa Sadiq', 'Zainab Lawal', 'Samuel Ike', 'Bisi Ogundipe',
]

const emptyTeam = (): SaveTeamInput => ({
  name: '',
  department: '',
  leadName: '',
  memberNames: [],
  specialistCapabilities: [],
  institutionIds: [],
})

export function TeamsPage() {
  const navigate = useNavigate()
  const actor = useActor()
  const canManage = can(actor.actorRole, 'manage-teams')
  const institutionActor = isInstitutionRole(actor.actorRole)

  const [teams, setTeams] = useState<TeamRecord[] | null>(null)
  const [departments, setDepartments] = useState<DepartmentRecord[]>([])
  const [institutions, setInstitutions] = useState<Array<{ id: string; name: string; code: string }>>([])
  const [busy, setBusy] = useState(false)
  const [editOpen, setEditOpen] = useState(false)
  const [editing, setEditing] = useState<TeamRecord | null>(null)
  const [draft, setDraft] = useState<SaveTeamInput>(emptyTeam)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [capabilityText, setCapabilityText] = useState('')

  const load = useCallback(async () => {
    const [teamList, deptList, instPage] = await Promise.all([
      adminService.listTeams(),
      adminService.listDepartments(),
      institutionService.list({ page: 1, pageSize: 200 }),
    ])
    setTeams(teamList)
    setDepartments(deptList)
    setInstitutions(instPage.items.map((i) => ({ id: i.id, name: i.tradingName, code: i.code })))
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const stats = useMemo(() => {
    const all = teams ?? []
    return {
      teams: all.length,
      departments: departments.length,
      members: new Set(all.flatMap((t) => t.memberNames)).size,
      activeExams: all.reduce((sum, t) => sum + t.activeExaminationCount, 0),
    }
  }, [teams, departments])

  const openCreate = () => {
    setEditing(null)
    setDraft({ ...emptyTeam(), department: departments[0]?.name ?? '' })
    setCapabilityText('')
    setErrors({})
    setEditOpen(true)
  }

  const openEdit = (team: TeamRecord) => {
    setEditing(team)
    setDraft({
      name: team.name,
      department: team.department,
      leadName: team.leadName,
      memberNames: [...team.memberNames],
      specialistCapabilities: [...team.specialistCapabilities],
      institutionIds: [...team.institutionIds],
    })
    setCapabilityText(team.specialistCapabilities.join(', '))
    setErrors({})
    setEditOpen(true)
  }

  const save = async () => {
    const next: Record<string, string> = {}
    if (!draft.name.trim()) next.name = 'Team name is required.'
    if (!draft.leadName) next.leadName = 'Select a team lead.'
    if (draft.memberNames.length === 0) next.memberNames = 'A team needs at least one member.'
    setErrors(next)
    if (Object.keys(next).length > 0) return
    setBusy(true)
    try {
      const payload: SaveTeamInput = {
        ...draft,
        specialistCapabilities: capabilityText
          .split(',')
          .map((c) => c.trim())
          .filter(Boolean),
      }
      await adminService.saveTeam(editing?.id ?? null, payload, actor)
      await load()
      setBusy(false)
      setEditOpen(false)
      toast.success('Saved in prototype session', `Team ${editing ? 'updated' : 'created'} — session-only demo change (§17.4).`)
    } catch (err) {
      setBusy(false)
      if (err instanceof DemoPermissionError) toast.error('Demo permission denied', err.message)
      else toast.error('Demo action failed', err instanceof Error ? err.message : 'prototype error')
    }
  }

  const toggleMember = (name: string) =>
    setDraft((d) => ({
      ...d,
      memberNames: d.memberNames.includes(name) ? d.memberNames.filter((m) => m !== name) : [...d.memberNames, name],
      leadName: d.leadName,
    }))

  const toggleInstitution = (id: string) =>
    setDraft((d) => ({
      ...d,
      institutionIds: d.institutionIds.includes(id) ? d.institutionIds.filter((x) => x !== id) : [...d.institutionIds, id],
    }))

  if (institutionActor) {
    return (
      <div>
        <PageHeader title="Teams & Departments" subtitle="Regulator-only administration screen (Spec §14.5)" />
        <PermissionNote action="manage-teams" hint="Institution portal roles are refused regulator team administration in the prototype (§19)." />
      </div>
    )
  }

  const maxWorkload = Math.max(...(teams ?? [{ workloadScore: 1 }]).map((t) => t.workloadScore), 1)

  return (
    <div>
      <PageHeader
        title="Teams & Departments"
        subtitle={
          <span className="flex flex-wrap items-center gap-x-2">
            <span>Department register and supervisory teams over the shared demo portfolios</span>
            <AdminPill />
          </span>
        }
        actions={
          canManage ? (
            <Button variant="primary" iconLeft={<Plus className="h-3.5 w-3.5" />} onClick={openCreate}>
              Create team
            </Button>
          ) : (
            <span className="rounded-lg border border-line bg-page px-3 py-1.5 text-[11px] text-ink-secondary">
              Creating or editing teams requires the manage-teams demo permission
            </span>
          )
        }
      />

      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Supervisory teams" value={stats.teams} icon={Contact} tone="blue" footer="Seeded + session-created" />
        <StatCard label="Departments" value={stats.departments} icon={Building2} tone="green" footer="Department register" />
        <StatCard label="Staff assigned" value={stats.members} icon={Users} tone="purple" footer="Unique demo identities" />
        <StatCard label="Active examinations" value={stats.activeExams} icon={Contact} tone="orange" footer="Derived from the examination register" />
      </div>

      {teams === null ? (
        <LoadingSkeleton rows={6} className="rounded-xl border border-line bg-card" />
      ) : (
        <div className="space-y-6">
          {/* Department register */}
          <Card>
            <CardHeader title="Department register" subtitle="Supervisory departments of the demo authority (§14.5)" />
            <CardBody>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
                {departments.map((d) => (
                  <div key={d.id} className="rounded-lg border border-line bg-page p-3">
                    <p className="text-xs font-semibold text-ink">{d.name}</p>
                    <p className="mt-0.5 text-[11px] text-ink-secondary">Head: {d.headName}</p>
                    <p className="mt-1 text-[11px] leading-relaxed text-ink-tertiary">{d.description}</p>
                    <p className="mt-1.5 text-[10px] text-ink-tertiary">
                      {d.teamIds.length > 0 ? `${d.teamIds.length} team(s)` : 'No supervisory teams (specialist function)'}
                    </p>
                  </div>
                ))}
              </div>
            </CardBody>
          </Card>

          {/* Supervisory teams */}
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
            {teams.map((team) => (
              <Card key={team.id} className="flex flex-col">
                <CardHeader
                  title={
                    <span className="flex items-center gap-2">
                      {team.name}
                      {team.provisional && <AdminPill label="Created (demo)" />}
                    </span>
                  }
                  subtitle={`${team.department} · lead ${team.leadName}`}
                  action={
                    canManage ? (
                      <Button variant="outline" size="sm" onClick={() => openEdit(team)}>
                        Edit team
                      </Button>
                    ) : undefined
                  }
                />
                <CardBody className="flex flex-1 flex-col gap-3">
                  <div className="grid grid-cols-3 gap-2 text-center">
                    <div className="rounded-lg bg-page p-2">
                      <p className="kpi-value text-lg">{team.memberNames.length}</p>
                      <p className="text-[10px] text-ink-secondary">Members</p>
                    </div>
                    <div className="rounded-lg bg-page p-2">
                      <p className="kpi-value text-lg">{team.institutionIds.length}</p>
                      <p className="text-[10px] text-ink-secondary">Portfolio institutions</p>
                    </div>
                    <div className="rounded-lg bg-page p-2">
                      <p className="kpi-value text-lg">{team.activeExaminationCount}</p>
                      <p className="text-[10px] text-ink-secondary">Active exams</p>
                    </div>
                  </div>

                  <div>
                    <p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-ink-tertiary">Members</p>
                    <div className="flex flex-wrap gap-1.5">
                      {team.memberNames.map((m) => (
                        <span
                          key={m}
                          className={cx(
                            'rounded-full px-2 py-0.5 text-[10px] font-semibold',
                            m === team.leadName ? 'bg-tint-blue text-primary' : 'bg-page text-ink-secondary',
                          )}
                        >
                          {m}
                          {m === team.leadName && ' · lead'}
                        </span>
                      ))}
                    </div>
                  </div>

                  {team.specialistCapabilities.length > 0 && (
                    <div>
                      <p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-ink-tertiary">Specialist capabilities</p>
                      <div className="flex flex-wrap gap-1.5">
                        {team.specialistCapabilities.map((c) => (
                          <span key={c} className="rounded-full bg-tint-purple px-2 py-0.5 text-[10px] font-semibold text-purple">
                            {c}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  <div>
                    <p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-ink-tertiary">Institution portfolio</p>
                    <div className="flex flex-wrap gap-1.5">
                      {team.institutionIds.length === 0 ? (
                        <span className="text-[11px] text-ink-secondary">No institutions assigned.</span>
                      ) : (
                        team.institutionIds.map((id) => {
                          const inst = institutions.find((i) => i.id === id)
                          return (
                            <button
                              key={id}
                              type="button"
                              className="cursor-pointer rounded-full bg-tint-blue px-2 py-0.5 text-[10px] font-semibold text-primary hover:underline"
                              onClick={() => navigate(`/app/institutions/${id}`)}
                            >
                              {inst ? `${inst.name} (${inst.code})` : 'Institution'} →
                            </button>
                          )
                        })
                      )}
                    </div>
                  </div>

                  <div className="mt-auto">
                    <ProgressBar
                      value={Math.round((team.workloadScore / maxWorkload) * 100)}
                      tone={team.workloadScore > 70 ? 'warning' : 'primary'}
                      label={`Workload distribution (demo heuristic) — score ${team.workloadScore}`}
                    />
                  </div>
                </CardBody>
              </Card>
            ))}
          </div>
        </div>
      )}

      <AdminHonestyFooter />

      <Modal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        size="lg"
        title={editing ? `Edit team — ${editing.name}` : 'Create supervisory team'}
        description="Session-only demo change (§17.4) — nothing is persisted beyond the prototype session."
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setEditOpen(false)}>Cancel</Button>
            <Button variant="primary" loading={busy} onClick={() => void save()}>
              {editing ? 'Save changes' : 'Create team'} (demo)
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <TextInput label="Team name" required value={draft.name} error={errors.name} onChange={(e) => setDraft((d) => ({ ...d, name: e.target.value }))} />
            <Select
              label="Department"
              options={[...new Set([...departments.map((d) => d.name), ...teams?.map((t) => t.department) ?? []])].map((d) => ({ value: d, label: d }))}
              value={draft.department}
              onChange={(e) => setDraft((d) => ({ ...d, department: e.target.value }))}
            />
            <Select
              label="Team lead"
              required
              placeholder="Select lead…"
              options={STAFF_POOL.map((s) => ({ value: s, label: s }))}
              value={draft.leadName}
              error={errors.leadName}
              onChange={(e) => setDraft((d) => ({ ...d, leadName: e.target.value }))}
            />
            <TextInput
              label="Specialist capabilities"
              help="Comma-separated, e.g. AML/CFT, Cyber resilience"
              value={capabilityText}
              onChange={(e) => setCapabilityText(e.target.value)}
            />
          </div>
          <fieldset>
            <legend className="text-sm font-medium text-gray-700">
              Members <span className="ml-0.5 text-error" aria-hidden="true">*</span>
            </legend>
            {errors.memberNames && <p role="alert" className="mb-1 text-xs text-red-600">{errors.memberNames}</p>}
            <div className="grid max-h-44 grid-cols-1 gap-1.5 overflow-y-auto rounded-lg border border-line bg-page p-3 md:grid-cols-2">
              {STAFF_POOL.map((name) => (
                <Checkbox key={name} label={name} checked={draft.memberNames.includes(name)} onChange={() => toggleMember(name)} />
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend className="text-sm font-medium text-gray-700">Institution portfolio</legend>
            <div className="grid max-h-44 grid-cols-1 gap-1.5 overflow-y-auto rounded-lg border border-line bg-page p-3 md:grid-cols-2">
              {institutions.map((inst) => (
                <Checkbox
                  key={inst.id}
                  label={`${inst.name} (${inst.code})`}
                  checked={draft.institutionIds.includes(inst.id)}
                  onChange={() => toggleInstitution(inst.id)}
                />
              ))}
            </div>
          </fieldset>
        </div>
      </Modal>
    </div>
  )
}
