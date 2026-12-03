import { Pencil, Plus } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { api, ApiError } from '@/api/client'
import type { TeamSummary } from '@core/types'
import { useApi } from '@/hooks/useApi'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Dialog } from '@/components/ui/dialog'
import { Input, Label, Select } from '@/components/ui/input'
import { Alert, ErrorBox, PageHeader, Skeleton } from '@/components/ui/misc'
import { Table, TBody, TD, TH, THead, TR } from '@/components/ui/table'
import { pct } from '@/lib/format'

export function TeamsPage() {
  const { data, error, reload } = useApi('listTeams', {})
  const people = useApi('listPeople', {})
  const [edit, setEdit] = useState<{ team: TeamSummary | null } | null>(null)
  if (error) return <ErrorBox error={error} onRetry={reload} />
  if (!data) return <Skeleton className="h-64" />
  return (
    <>
      <PageHeader title="Teams" description="Each team has one District Manager." actions={<Button onClick={() => setEdit({ team: null })}><Plus /> Add team</Button>} />
      <Card><CardContent className="px-0 pb-2">
        <Table>
          <THead><TR><TH>Team</TH><TH>District Manager</TH><TH>Members</TH><TH>Submitted</TH><TH>Average</TH><TH className="text-right">Edit</TH></TR></THead>
          <TBody data-testid="teams">
            {data.map((t) => (
              <TR key={t.team_id}>
                <TD><Link className="font-medium text-brand-700 hover:underline" to={`/manager/team/${t.team_id}`}>{t.team_name}</Link><div className="font-mono text-xs text-slate-400">{t.team_id}</div></TD>
                <TD>{t.dm_name}</TD><TD>{t.members}</TD><TD>{t.submitted}</TD><TD className="tabular">{pct(t.average)}</TD>
                <TD className="text-right"><Button size="icon" variant="ghost" aria-label={`Edit ${t.team_name}`} onClick={() => setEdit({ team: t })}><Pencil /></Button></TD>
              </TR>
            ))}
          </TBody>
        </Table>
      </CardContent></Card>
      {edit && <TeamDialog team={edit.team} dms={(people.data ?? []).filter((p) => p.role === 'dm')} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); reload() }} />}
    </>
  )
}

function TeamDialog({ team, dms, onClose, onSaved }: { team: TeamSummary | null; dms: { user_id: string; full_name: string }[]; onClose: () => void; onSaved: () => void }) {
  const [name, setName] = useState(team?.team_name ?? '')
  const [dm, setDm] = useState(dms.find((d) => d.full_name === team?.dm_name)?.user_id ?? dms[0]?.user_id ?? '')
  const [err, setErr] = useState<string | null>(null)
  const save = async () => {
    try { await api('saveTeam', { isNew: !team, team: { team_id: team?.team_id, team_name: name, dm_user_id: dm } }); onSaved() }
    catch (e) { setErr(e instanceof ApiError ? e.message : 'Something went wrong') }
  }
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()} title={team ? 'Edit team' : 'Add team'}>
      <div className="space-y-3">
        <div><Label htmlFor="t-name">Team name</Label><Input id="t-name" value={name} onChange={(e) => setName(e.target.value)} /></div>
        <div><Label htmlFor="t-dm">District Manager</Label><Select id="t-dm" className="w-full" value={dm} onChange={(e) => setDm(e.target.value)}>{dms.map((d) => <option key={d.user_id} value={d.user_id}>{d.full_name}</option>)}</Select></div>
        {err && <Alert tone="error">{err}</Alert>}
        <div className="flex justify-end gap-2"><Button variant="outline" onClick={onClose}>Cancel</Button><Button onClick={save}>Save</Button></div>
      </div>
    </Dialog>
  )
}
