import { CheckCircle2, CircleDashed, Clock, Users } from 'lucide-react'
import { useState } from 'react'
import { useParams } from 'react-router'
import { useAuth } from '@/auth/AuthProvider'
import { useApi } from '@/hooks/useApi'
import { useBase } from '@/hooks/useBase'
import { TrendChart } from '@/components/charts/TrendChart'
import { MembersTable } from '@/components/kpi/MembersTable'
import { QuestionAverages } from '@/components/kpi/QuestionAverages'
import { StatCard } from '@/components/kpi/StatCard'
import { PeriodSelect } from '@/components/PeriodSelect'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { ErrorBox, PageHeader, Skeleton } from '@/components/ui/misc'
import { pct, periodShort } from '@/lib/format'

/** Team dashboard. A District Manager sees their own team; a Manager opens any team through :teamId. */
export function TeamPage() {
  const { session } = useAuth()
  const base = useBase()
  const { teamId } = useParams()
  const [period, setPeriod] = useState<string | undefined>()
  const { data, error, reload } = useApi('getTeam', { teamId, periodId: period }, [teamId, period])
  const periods = useApi('listPeriods', {})
  if (error) return <ErrorBox error={error} onRetry={reload} />
  if (!data) return <Skeleton className="h-96" />
  return (
    <>
      <PageHeader
        title={data.team.team_name}
        description={`District Manager: ${data.team.dm_name} · ${data.period.label}`}
        actions={periods.data && <PeriodSelect periods={periods.data} value={period ?? data.period.period_id} onChange={setPeriod} />}
      />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard testId="team-average" label={session?.role === 'dm' ? 'My KPI (team average)' : 'Team average'} value={pct(data.average)} icon={Users} hint="Average of the submitted employees" />
        <StatCard testId="c-submitted" label="Submitted" value={`${data.counts.submitted} / ${data.counts.total}`} icon={CheckCircle2} />
        <StatCard testId="c-progress" label="In progress" value={data.counts.in_progress} icon={Clock} />
        <StatCard testId="c-pending" label="Not started" value={data.counts.pending} icon={CircleDashed} />
      </div>
      <Card className="mt-6">
        <CardHeader><CardTitle>Team members</CardTitle></CardHeader>
        <CardContent className="px-0 pb-2"><MembersTable rows={data.rows} base={base} /></CardContent>
      </Card>
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card><CardHeader><CardTitle>Average per question</CardTitle></CardHeader><CardContent><QuestionAverages rows={data.question_averages} /></CardContent></Card>
        <Card>
          <CardHeader><CardTitle>Team average by month</CardTitle></CardHeader>
          <CardContent><TrendChart name="Team average" data={data.trend.map((t) => ({ label: periodShort(t.period_id), value: t.overall }))} /></CardContent>
        </Card>
      </div>
    </>
  )
}
