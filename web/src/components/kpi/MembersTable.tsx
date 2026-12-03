import { Link } from 'react-router'
import type { MemberRow } from '@core/types'
import { StateBadge } from '@/components/kpi/StateBadge'
import { StatusBadge } from '@/components/kpi/StatusBadge'
import { Table, TBody, TD, TH, THead, TR } from '@/components/ui/table'
import { dateTime, pct } from '@/lib/format'

export function MembersTable({ rows, base, showTeam }: { rows: MemberRow[]; base: string; showTeam?: boolean }) {
  return (
    <Table>
      <THead>
        <TR><TH>#</TH><TH>Name</TH>{showTeam && <TH>Team</TH>}<TH>State</TH><TH>Overall</TH><TH>Status</TH><TH>Updated</TH></TR>
      </THead>
      <TBody data-testid="members">
        {rows.map((r, i) => (
          <TR key={r.user_id} data-testid={`row-${r.user_id}`}>
            <TD className="tabular text-slate-400">{i + 1}</TD>
            <TD><Link className="font-medium text-brand-700 hover:underline" to={`${base}/person/${r.user_id}`}>{r.full_name}</Link><div className="text-xs text-slate-500">{r.user_id}</div></TD>
            {showTeam && <TD>{r.team_name}</TD>}
            <TD><StateBadge state={r.state} /></TD>
            <TD className="tabular font-semibold">{pct(r.overall)}</TD>
            <TD><StatusBadge status={r.status} /></TD>
            <TD className="text-xs text-slate-500">{dateTime(r.updated_at)}</TD>
          </TR>
        ))}
      </TBody>
    </Table>
  )
}
