import { Link, useParams, useSearchParams } from 'react-router'
import { ArrowLeft } from 'lucide-react'
import type { MonthRef } from '@core/types'
import { ReportSkeleton, ReportView } from '@/components/kpi/ReportView'
import { MonthSelect } from '@/components/MonthSelect'
import { Alert, PageHeader } from '@/components/ui/misc'
import { useApi } from '@/hooks/useApi'
import { useCurrentMonth } from '@/hooks/usePeriod'
import { monthLabel, monthValue, parseMonthValue } from '@/lib/format'

export function EmployeeDetailPage() {
  const { id = '' } = useParams()
  const current = useCurrentMonth()
  const [params, setParams] = useSearchParams()
  const month: MonthRef = params.get('month') ? parseMonthValue(params.get('month')!) : current
  const { data, error, loading } = useApi('getEmployeeDashboard', { employeeId: id, ...month }, [id, month.month, month.year])

  return (
    <>
      <Link to={`/admin?month=${monthValue(month)}`} className="mb-4 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800">
        <ArrowLeft className="size-4" aria-hidden /> Team overview
      </Link>
      <PageHeader
        title={data?.report.employee_name ?? id}
        description={`${id} · ${monthLabel(month)}`}
        actions={<MonthSelect value={month} onChange={(m) => setParams({ month: monthValue(m) }, { replace: true })} end={current} testId="detail-month" />}
      />
      {error && <Alert tone="error">{error.message}</Alert>}
      {loading && !data && <ReportSkeleton />}
      {data && <ReportView report={data.report} previous={data.previous} trend={data.trend} emptyText={`No report submitted for ${monthLabel(month)}.`} />}
    </>
  )
}
