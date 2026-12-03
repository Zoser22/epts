import { useAuth } from '@/auth/AuthProvider'
import { useApi } from '@/hooks/useApi'
import { TrendChart } from '@/components/charts/TrendChart'
import { StatusBadge } from '@/components/kpi/StatusBadge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { ErrorBox, PageHeader, Skeleton } from '@/components/ui/misc'
import { Table, TBody, TD, TH, THead, TR } from '@/components/ui/table'
import { pct, periodLabel, periodShort, statusFor } from '@/lib/format'

export function HistoryPage() {
  const { session } = useAuth()
  const { data, error, reload } = useApi('getPerson', {})
  if (error) return <ErrorBox error={error} onRetry={reload} />
  if (!data) return <Skeleton className="h-80" />
  const rows = [...data.trend].reverse()
  return (
    <>
      <PageHeader title="My history" description="Your overall result for every month." />
      <Card className="mb-6">
        <CardHeader><CardTitle>Overall by month</CardTitle></CardHeader>
        <CardContent><TrendChart data={data.trend.map((t) => ({ label: periodShort(t.period_id), value: t.overall }))} /></CardContent>
      </Card>
      <Card>
        <Table>
          <THead><TR><TH>Month</TH><TH>Overall</TH><TH>Status</TH></TR></THead>
          <TBody data-testid="history-rows">
            {rows.map((r) => (
              <TR key={r.period_id}>
                <TD>{periodLabel(r.period_id)}</TD>
                <TD className="tabular">{pct(r.overall)}</TD>
                <TD><StatusBadge status={statusFor(r.overall, session?.settings.achieved_at, session?.settings.on_track_at)} /></TD>
              </TR>
            ))}
          </TBody>
        </Table>
      </Card>
    </>
  )
}
