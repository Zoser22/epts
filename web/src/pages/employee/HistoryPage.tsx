import { useEffect, useState } from 'react'
import { CalendarDays } from 'lucide-react'
import type { MonthRef } from '@core/types'
import { ReportSkeleton, ReportView } from '@/components/kpi/ReportView'
import { Select } from '@/components/ui/input'
import { Alert, EmptyState, PageHeader } from '@/components/ui/misc'
import { useApi } from '@/hooks/useApi'
import { monthLabel, monthValue, parseMonthValue } from '@/lib/format'

export function HistoryPage() {
  const months = useApi('listMyMonths', {})
  const [selected, setSelected] = useState<MonthRef | null>(null)
  useEffect(() => {
    if (!selected && months.data?.length) setSelected(months.data[0])
  }, [months.data, selected])
  const history = useApi('getMyHistory', selected, [selected?.month, selected?.year])

  return (
    <>
      <PageHeader
        title="History"
        description="Your performance in previous months. Closed months are read-only."
        actions={
          months.data?.length ? (
            <label className="flex items-center gap-2 text-sm text-slate-600">
              <CalendarDays className="size-4" aria-hidden />
              <span className="sr-only sm:not-sr-only">Month</span>
              <Select aria-label="Select month" data-testid="history-month" value={selected ? monthValue(selected) : ''} onChange={(e) => setSelected(parseMonthValue(e.target.value))}>
                {months.data.map((m) => (
                  <option key={monthValue(m)} value={monthValue(m)}>
                    {monthLabel(m)}
                  </option>
                ))}
              </Select>
            </label>
          ) : null
        }
      />
      {(months.error || history.error) && <Alert tone="error">{(months.error || history.error)!.message}</Alert>}
      {months.data && months.data.length === 0 && <EmptyState title="No history yet">Your reports will appear here after your first submission.</EmptyState>}
      {(months.loading || history.loading) && !history.data && <ReportSkeleton />}
      {history.data && <ReportView report={history.data.report} previous={history.data.previous} />}
    </>
  )
}
