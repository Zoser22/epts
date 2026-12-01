import { Link, useLocation } from 'react-router'
import { PencilLine, Send } from 'lucide-react'
import { useAuth } from '@/auth/AuthProvider'
import { ReportSkeleton, ReportView } from '@/components/kpi/ReportView'
import { Button } from '@/components/ui/button'
import { Alert, PageHeader } from '@/components/ui/misc'
import { useApi } from '@/hooks/useApi'
import { monthLabel } from '@/lib/format'

export function DashboardPage() {
  const { session } = useAuth()
  const { data, error, loading } = useApi('getMyDashboard', {})
  const saved = (useLocation().state as { saved?: boolean } | null)?.saved
  const period = data?.period ?? session?.period
  const month = period ? monthLabel({ month: period.current_reporting_month, year: period.current_reporting_year }) : ''
  const open = period?.reporting_period_status === 'OPEN'

  return (
    <>
      <PageHeader
        title={`Welcome, ${session?.name.split(' ')[0] ?? ''}`}
        description={
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span data-testid="employee-id">{session?.employee_id}</span>
            <span aria-hidden>·</span>
            <span data-testid="current-month">{month}</span>
            <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${open ? 'bg-green-50 text-green-700' : 'bg-slate-100 text-slate-600'}`}>{open ? 'Period open' : 'Period closed'}</span>
          </span>
        }
        actions={
          open && (
            <Button asChild>
              <Link to="/submit">
                {data?.report.submitted ? <PencilLine aria-hidden /> : <Send aria-hidden />}
                {data?.report.submitted ? 'Update Monthly Performance' : 'Submit Monthly Performance'}
              </Link>
            </Button>
          )
        }
      />
      {saved && (
        <Alert tone="success" className="mb-4">
          Your report is saved and visible to your manager.
        </Alert>
      )}
      {error && <Alert tone="error">{error.message}</Alert>}
      {loading && !data && <ReportSkeleton />}
      {data && (
        <ReportView
          report={data.report}
          trend={data.trend}
          emptyText={open ? `You haven't submitted your numbers for ${month} yet.` : `The ${month} period is closed.`}
        />
      )}
    </>
  )
}
