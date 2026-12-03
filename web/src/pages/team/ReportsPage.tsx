import { Download, FileSpreadsheet, Printer } from 'lucide-react'
import { useState } from 'react'
import { useAuth } from '@/auth/AuthProvider'
import { useApi } from '@/hooks/useApi'
import { PeriodSelect } from '@/components/PeriodSelect'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Select } from '@/components/ui/input'
import { ErrorBox, PageHeader, Skeleton } from '@/components/ui/misc'
import { Table, TBody, TD, TH, THead, TR } from '@/components/ui/table'
import { exportCsv, exportXlsx, printPage } from '@/lib/export'
import { pct } from '@/lib/format'

/** Report for a month (and a team): print/PDF, CSV and Excel. The server decides which rows are allowed. */
export function ReportsPage() {
  const { session } = useAuth()
  const [period, setPeriod] = useState<string | undefined>()
  const [team, setTeam] = useState('')
  const periods = useApi('listPeriods', {})
  const teams = useApi('listTeams', session?.role === 'manager' ? {} : null)
  const rep = useApi('exportReport', { periodId: period, teamId: team || undefined }, [period, team])
  if (rep.error) return <ErrorBox error={rep.error} onRetry={rep.reload} />
  const pid = period ?? session?.current_period.period_id ?? ''
  const name = `zoser-performance-${pid}${team ? '-' + team : ''}`
  // one line per person for the on-screen table
  const people = rep.data ? [...new Map(rep.data.map((r) => [r.user_id, r])).values()] : []
  return (
    <>
      <PageHeader
        title="Reports"
        description="Download or print the month."
        actions={
          <div className="flex flex-wrap items-center gap-2 no-print">
            {periods.data && <PeriodSelect periods={periods.data} value={pid} onChange={setPeriod} />}
            {teams.data && (
              <Select aria-label="Team" value={team} onChange={(e) => setTeam(e.target.value)}>
                <option value="">All teams</option>
                {teams.data.map((t) => <option key={t.team_id} value={t.team_id}>{t.team_name}</option>)}
              </Select>
            )}
          </div>
        }
      />
      <div className="mb-4 flex flex-wrap gap-2 no-print">
        <Button variant="outline" onClick={printPage} data-testid="print"><Printer /> Print / PDF</Button>
        <Button variant="outline" disabled={!rep.data} onClick={() => rep.data && exportCsv(rep.data, name)} data-testid="csv"><Download /> CSV</Button>
        <Button variant="outline" disabled={!rep.data} onClick={() => rep.data && exportXlsx(rep.data, name)} data-testid="xlsx"><FileSpreadsheet /> Excel</Button>
      </div>
      {!rep.data ? <Skeleton className="h-64" /> : (
        <Card>
          <CardContent className="px-0 pb-2">
            <Table>
              <THead><TR><TH>ID</TH><TH>Name</TH><TH>Team</TH><TH>State</TH><TH>Overall</TH></TR></THead>
              <TBody data-testid="report-rows">
                {people.map((r) => <TR key={r.user_id}><TD>{r.user_id}</TD><TD>{r.full_name}</TD><TD>{r.team_name}</TD><TD>{r.state}</TD><TD className="tabular font-semibold">{pct(r.overall)}</TD></TR>)}
              </TBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </>
  )
}
