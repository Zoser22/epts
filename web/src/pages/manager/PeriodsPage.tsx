import { useState } from 'react'
import { api, ApiError } from '@/api/client'
import { useApi } from '@/hooks/useApi'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Alert, ErrorBox, PageHeader, Skeleton } from '@/components/ui/misc'
import { Table, TBody, TD, TH, THead, TR } from '@/components/ui/table'

export function PeriodsPage() {
  const { data, error, reload } = useApi('listPeriods', {})
  const [msg, setMsg] = useState<string | null>(null)
  if (error) return <ErrorBox error={error} onRetry={reload} />
  if (!data) return <Skeleton className="h-64" />
  const toggle = async (id: string, status: 'OPEN' | 'CLOSED') => {
    try { await api('setPeriodStatus', { periodId: id, status }); reload() } catch (e) { setMsg(e instanceof ApiError ? e.message : 'Something went wrong') }
  }
  return (
    <>
      <PageHeader title="Reporting periods" description="Entry is open at any time. Close a month only if you want to stop all entries for it." />
      {msg && <Alert tone="error" className="mb-4">{msg}</Alert>}
      <Card><CardContent className="px-0 pb-2">
        <Table className="min-w-0">
          <THead><TR><TH>Month</TH><TH>Status</TH><TH className="text-right">Action</TH></TR></THead>
          <TBody data-testid="periods">
            {data.map((p) => (
              <TR key={p.period_id}>
                <TD className="font-medium">{p.label}{p.is_current && <span className="ml-2 rounded-full bg-brand-50 px-2 py-0.5 text-xs text-brand-700">Current</span>}</TD>
                <TD>{p.status === 'OPEN' ? 'Open' : 'Closed'}</TD>
                <TD className="text-right"><Button size="sm" variant="outline" onClick={() => toggle(p.period_id, p.status === 'OPEN' ? 'CLOSED' : 'OPEN')}>{p.status === 'OPEN' ? 'Close month' : 'Reopen month'}</Button></TD>
              </TR>
            ))}
          </TBody>
        </Table>
      </CardContent></Card>
    </>
  )
}
