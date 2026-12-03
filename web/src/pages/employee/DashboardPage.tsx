import { Link } from 'react-router'
import { Send } from 'lucide-react'
import { useState } from 'react'
import { useAuth } from '@/auth/AuthProvider'
import { useApi } from '@/hooks/useApi'
import { PeriodSelect } from '@/components/PeriodSelect'
import { PersonReport } from '@/components/kpi/PersonReport'
import { Button } from '@/components/ui/button'
import { Alert, ErrorBox, PageHeader, Skeleton } from '@/components/ui/misc'

export function DashboardPage() {
  const { session } = useAuth()
  const [period, setPeriod] = useState<string | undefined>()
  const { data, error, loading, reload } = useApi('getPerson', { periodId: period }, [period])
  const periodId = period ?? data?.view.period_id ?? session?.current_period.period_id ?? ''

  return (
    <>
      <PageHeader
        title={`Hello, ${session?.name.split(' ')[0] ?? ''}`}
        description={session?.team_name ? `${session.team_name} · ${session.user_id}` : session?.user_id}
        actions={data && <PeriodSelect periods={data.periods} value={periodId} onChange={setPeriod} />}
      />
      {error && <ErrorBox error={error} onRetry={reload} />}
      {loading && !data && <Skeleton className="h-96" />}
      {data && (
        <div className="space-y-6">
          {data.view.state !== 'SUBMITTED' && (
            <Alert tone="info">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span data-testid="not-submitted">
                  {data.view.state === 'IN_PROGRESS' ? 'You started this month but have not submitted yet.' : 'You have not entered this month yet.'}
                </span>
                <Button asChild size="sm">
                  <Link to="/submit">
                    <Send /> {data.view.state === 'IN_PROGRESS' ? 'Continue' : 'Start now'}
                  </Link>
                </Button>
              </div>
            </Alert>
          )}
          <PersonReport data={data} />
        </div>
      )}
    </>
  )
}
