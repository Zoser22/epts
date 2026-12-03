import { useApi } from '@/hooks/useApi'
import { Card, CardContent } from '@/components/ui/card'
import { ErrorBox, PageHeader, Skeleton } from '@/components/ui/misc'
import { Table, TBody, TD, TH, THead, TR } from '@/components/ui/table'
import { dateTime } from '@/lib/format'

export function AuditPage() {
  const { data, error, reload } = useApi('listAudit', { limit: 200 })
  if (error) return <ErrorBox error={error} onRetry={reload} />
  if (!data) return <Skeleton className="h-64" />
  return (
    <>
      <PageHeader title="Audit log" description="Every login, edit, reset and setting change. Newest first." />
      <Card><CardContent className="px-0 pb-2">
        <Table className="min-w-[760px]">
          <THead><TR><TH>When</TH><TH>Who</TH><TH>Action</TH><TH>Target</TH><TH>Before</TH><TH>After</TH></TR></THead>
          <TBody data-testid="audit">
            {data.map((a, i) => (
              <TR key={i}><TD className="whitespace-nowrap text-xs">{dateTime(a.timestamp)}</TD><TD>{a.user_id}</TD><TD>{a.action}</TD><TD>{a.target}</TD><TD className="max-w-48 truncate text-xs text-slate-500" title={a.before}>{a.before}</TD><TD className="max-w-48 truncate text-xs text-slate-500" title={a.after}>{a.after}</TD></TR>
            ))}
          </TBody>
        </Table>
      </CardContent></Card>
    </>
  )
}
