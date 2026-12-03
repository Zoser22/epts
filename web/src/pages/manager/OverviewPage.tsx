import { CheckCircle2, KeyRound, ListChecks, ScrollText, Trophy, Users } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { useApi } from '@/hooks/useApi'
import { TrendChart } from '@/components/charts/TrendChart'
import { MembersTable } from '@/components/kpi/MembersTable'
import { QuestionAverages } from '@/components/kpi/QuestionAverages'
import { StatCard } from '@/components/kpi/StatCard'
import { PeriodSelect } from '@/components/PeriodSelect'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { ErrorBox, PageHeader, Skeleton } from '@/components/ui/misc'
import { Table, TBody, TD, TH, THead, TR } from '@/components/ui/table'
import { dateTime, pct, periodShort } from '@/lib/format'

export function OverviewPage() {
  const [period, setPeriod] = useState<string | undefined>()
  const { data, error, reload } = useApi('getOverview', { periodId: period }, [period])
  const periods = useApi('listPeriods', {})
  if (error) return <ErrorBox error={error} onRetry={reload} />
  if (!data) return <Skeleton className="h-96" />
  const c = data.counts
  const months = data.team_trends[0]?.points ?? []
  const merged = months.map((m, i) => ({ label: periodShort(m.period_id), value: data.team_trends.reduce((s, t) => s + (t.points[i]?.overall ?? 0), 0) / Math.max(1, data.team_trends.filter((t) => t.points[i]?.overall != null).length) }))
  return (
    <>
      <PageHeader title="Overview" description={`Everything for ${data.period.label}`} actions={periods.data && <PeriodSelect periods={periods.data} value={period ?? data.period.period_id} onChange={setPeriod} />} />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard testId="co-average" label="Company average" value={pct(data.average)} icon={Trophy} />
        <StatCard testId="co-submitted" label="Submission status" value={`${c.submitted} / ${c.total}`} icon={CheckCircle2} hint={`${c.in_progress} in progress · ${c.pending} not started`} />
        <StatCard label="User accounts" value={data.accounts.users} icon={Users} hint={`${data.accounts.locked} locked · ${data.accounts.inactive} inactive`} />
        <StatCard label="Reporting period" value={data.period.label} icon={ListChecks} hint={data.period.status === 'OPEN' ? 'Open' : 'Closed'} />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>Teams ranking</CardTitle></CardHeader>
          <CardContent className="px-0 pb-2">
            <Table className="min-w-0">
              <THead><TR><TH>#</TH><TH>Team</TH><TH>Submitted</TH><TH>Average</TH></TR></THead>
              <TBody data-testid="team-ranking">
                {data.team_ranking.map((t, i) => (
                  <TR key={t.team_id}><TD>{i + 1}</TD><TD><Link className="font-medium text-brand-700 hover:underline" to={`/manager/team/${t.team_id}`}>{t.team_name}</Link><div className="text-xs text-slate-500">DM: {t.dm_name}</div></TD><TD className="tabular">{t.submitted}/{t.members}</TD><TD className="tabular font-semibold">{pct(t.average)}</TD></TR>
                ))}
              </TBody>
            </Table>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Company average by month</CardTitle></CardHeader>
          <CardContent><TrendChart name="Company average" data={merged} /></CardContent>
        </Card>
      </div>

      <Card className="mt-6">
        <CardHeader><CardTitle>Questions and teams</CardTitle></CardHeader>
        <CardContent><QuestionAverages rows={data.question_averages} /></CardContent>
      </Card>

      <Card className="mt-6">
        <CardHeader><CardTitle>Employees ranking</CardTitle></CardHeader>
        <CardContent className="px-0 pb-2"><MembersTable rows={data.employee_ranking} base="/manager" showTeam /></CardContent>
      </Card>

      <Card className="mt-6">
        <CardHeader><CardTitle className="flex items-center gap-2"><ScrollText className="size-4" /> Recent activity</CardTitle><Link className="text-xs text-brand-700 hover:underline" to="/manager/audit">All</Link></CardHeader>
        <CardContent className="space-y-1.5 text-sm">
          {data.recent_audit.length === 0 && <p className="text-slate-500">Nothing yet.</p>}
          {data.recent_audit.map((a, i) => <p key={i} className="text-slate-600"><span className="text-xs text-slate-400">{dateTime(a.timestamp)}</span> · {a.user_id} · {a.action} · {a.target}</p>)}
        </CardContent>
      </Card>
      <p className="mt-4 text-xs text-slate-400"><KeyRound className="mr-1 inline size-3" />Passwords are never shown here.</p>
    </>
  )
}
