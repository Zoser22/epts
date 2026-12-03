import { KeyRound, Lock, LockOpen, Pencil, Plus } from 'lucide-react'
import { useState } from 'react'
import { api, ApiError } from '@/api/client'
import type { ActiveStatus, PersonRow, Role } from '@core/types'
import { useApi } from '@/hooks/useApi'
import { StateBadge } from '@/components/kpi/StateBadge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Dialog } from '@/components/ui/dialog'
import { Input, Label, Select } from '@/components/ui/input'
import { Alert, ErrorBox, PageHeader, Skeleton } from '@/components/ui/misc'
import { Table, TBody, TD, TH, THead, TR } from '@/components/ui/table'
import { pct } from '@/lib/format'

const ROLE = { employee: 'Employee', dm: 'District Manager', manager: 'Manager' } as const

export function PeoplePage() {
  const { data, error, reload } = useApi('listPeople', {})
  const teams = useApi('listTeams', {})
  const [edit, setEdit] = useState<{ person: PersonRow | null } | null>(null)
  const [secret, setSecret] = useState<{ who: string; password: string } | null>(null)
  const [msg, setMsg] = useState<string | null>(null)
  if (error) return <ErrorBox error={error} onRetry={reload} />
  if (!data) return <Skeleton className="h-96" />
  const act = async (fn: () => Promise<void>) => { try { await fn(); reload() } catch (e) { setMsg(e instanceof ApiError ? e.message : 'Something went wrong') } }
  return (
    <>
      <PageHeader title="People" description="Add people, change roles and teams, reset passwords, unlock accounts." actions={<Button onClick={() => setEdit({ person: null })} data-testid="add-person"><Plus /> Add person</Button>} />
      {msg && <Alert tone="error" className="mb-4">{msg}</Alert>}
      {secret && (
        <Alert tone="success" className="mb-4">
          <div data-testid="new-password">New password for <strong>{secret.who}</strong>: <code className="rounded bg-white px-1.5 py-0.5 font-mono text-base">{secret.password}</code>
            <p className="text-xs">Shown once. Give it to the person privately.</p></div>
        </Alert>
      )}
      <Card>
        <CardContent className="px-0 pb-2">
          <Table className="min-w-[860px]">
            <THead><TR><TH>ID</TH><TH>Name</TH><TH>Role</TH><TH>Team</TH><TH>State</TH><TH>Overall</TH><TH>Account</TH><TH className="text-right">Actions</TH></TR></THead>
            <TBody data-testid="people">
              {data.map((p) => (
                <TR key={p.user_id}>
                  <TD className="font-mono text-xs">{p.user_id}</TD>
                  <TD className="font-medium">{p.full_name}</TD>
                  <TD>{ROLE[p.role]}</TD>
                  <TD>{p.team_name || '—'}</TD>
                  <TD>{p.role === 'employee' ? <StateBadge state={p.state} /> : '—'}</TD>
                  <TD className="tabular">{pct(p.overall)}</TD>
                  <TD>{p.locked ? <span className="text-xs font-medium text-red-700">Locked</span> : p.active_status === 'ACTIVE' ? <span className="text-xs text-green-700">Active</span> : <span className="text-xs text-slate-500">Inactive</span>}</TD>
                  <TD className="text-right">
                    <div className="flex justify-end gap-1">
                      <Button size="icon" variant="ghost" aria-label={`Edit ${p.full_name}`} onClick={() => setEdit({ person: p })}><Pencil /></Button>
                      <Button size="icon" variant="ghost" aria-label={`Reset password of ${p.full_name}`} data-testid={`reset-${p.user_id}`} onClick={() => act(async () => { const r = await api('resetPassword', { userId: p.user_id }); setSecret({ who: p.full_name, password: r.password }) })}><KeyRound /></Button>
                      {p.locked && <Button size="icon" variant="ghost" aria-label={`Unlock ${p.full_name}`} data-testid={`unlock-${p.user_id}`} onClick={() => act(async () => { await api('unlockUser', { userId: p.user_id }) })}><LockOpen /></Button>}
                      {!p.locked && <Lock className="m-2.5 size-4 text-transparent" aria-hidden />}
                    </div>
                  </TD>
                </TR>
              ))}
            </TBody>
          </Table>
        </CardContent>
      </Card>
      {edit && <PersonDialog person={edit.person} teams={teams.data ?? []} onClose={() => setEdit(null)} onSaved={(pw, who) => { setEdit(null); if (pw) setSecret({ who, password: pw }); reload() }} />}
    </>
  )
}

function PersonDialog({ person, teams, onClose, onSaved }: { person: PersonRow | null; teams: { team_id: string; team_name: string }[]; onClose: () => void; onSaved: (pw: string | undefined, who: string) => void }) {
  const [name, setName] = useState(person?.full_name ?? '')
  const [role, setRole] = useState<Role>(person?.role ?? 'employee')
  const [team, setTeam] = useState(person?.team_id ?? '')
  const [status, setStatus] = useState<ActiveStatus>(person?.active_status ?? 'ACTIVE')
  const [err, setErr] = useState<string | null>(null)
  const save = async () => {
    try {
      const r = await api('saveUser', { isNew: !person, user: { user_id: person?.user_id, full_name: name, role, team_id: role === 'manager' ? '' : team, active_status: status } })
      onSaved(r.password, r.user.full_name)
    } catch (e) { setErr(e instanceof ApiError ? e.message : 'Something went wrong') }
  }
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()} title={person ? `Edit ${person.user_id}` : 'Add person'} description={person ? undefined : 'A password is generated and shown once.'}>
      <div className="space-y-3">
        <div><Label htmlFor="p-name">Full name</Label><Input id="p-name" value={name} onChange={(e) => setName(e.target.value)} /></div>
        <div className="grid grid-cols-2 gap-3">
          <div><Label htmlFor="p-role">Role</Label><Select id="p-role" className="w-full" value={role} onChange={(e) => setRole(e.target.value as Role)}>{(Object.keys(ROLE) as Role[]).map((r) => <option key={r} value={r}>{ROLE[r]}</option>)}</Select></div>
          <div><Label htmlFor="p-team">Team</Label><Select id="p-team" className="w-full" disabled={role === 'manager'} value={team} onChange={(e) => setTeam(e.target.value)}><option value="">—</option>{teams.map((t) => <option key={t.team_id} value={t.team_id}>{t.team_name}</option>)}</Select></div>
        </div>
        <div><Label htmlFor="p-status">Status</Label><Select id="p-status" className="w-full" value={status} onChange={(e) => setStatus(e.target.value as ActiveStatus)}><option value="ACTIVE">Active</option><option value="INACTIVE">Inactive</option></Select></div>
        {err && <Alert tone="error">{err}</Alert>}
        <div className="flex justify-end gap-2"><Button variant="outline" onClick={onClose}>Cancel</Button><Button onClick={save} data-testid="save-person">Save</Button></div>
      </div>
    </Dialog>
  )
}
