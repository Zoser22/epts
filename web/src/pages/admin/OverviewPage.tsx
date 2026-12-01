import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { CheckCircle2, ChevronRight, CircleDashed, Download, FileSpreadsheet, Gauge, Search, Users } from 'lucide-react'
import type { MonthRef } from '@core/types'
import { api, IS_DEMO } from '@/api/client'
import { KpiBarChart } from '@/components/charts/KpiBarChart'
import { TrendChart } from '@/components/charts/TrendChart'
import { StatCard } from '@/components/kpi/StatCard'
import { StatusBadge } from '@/components/kpi/StatusBadge'
import { MonthSelect } from '@/components/MonthSelect'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Alert, PageHeader, Skeleton } from '@/components/ui/misc'
import { Table, TBody, TD, TH, THead, TR } from '@/components/ui/table'
import { useApi } from '@/hooks/useApi'
import { useCurrentMonth } from '@/hooks/usePeriod'
import { dateTime, monthLabel, monthShort, monthValue, parseMonthValue, pct } from '@/lib/format'
import { exportCsv, exportXlsx } from '@/lib/export'

export function OverviewPage() {
  const current = useCurrentMonth()
  const [params, setParams] = useSearchParams()
  const month: MonthRef = params.get('month') ? parseMonthValue(params.get('month')!) : current
  const setMonth = (m: MonthRef) => setParams({ month: monthValue(m) }, { replace: true })
  const [query, setQuery] = useState('')
  const [exporting, setExporting] = useState<string | null>(null)
  const [exportError, setExportError] = useState<string | null>(null)

  const overview = useApi('getTeamOverview', month, [month.month, month.year])
  const trend = useApi('getTeamTrend', { count: 6, ...month }, [month.month, month.year])
  const o = overview.data

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase()
    return (o?.rows ?? []).filter((r) => !q || r.employee_name.toLowerCase().includes(q) || r.employee_id.toLowerCase().includes(q) || r.department.toLowerCase().includes(q))
  }, [o, query])

  const doExport = async (kind: 'csv' | 'xlsx') => {
    setExporting(kind)
    setExportError(null)
    try {
      const data = await api('exportReport', month)
      if (kind === 'csv') exportCsv(data, month)
      else await exportXlsx(data, month)
    } catch (e) {
      setExportError(e instanceof Error ? e.message : 'Export failed')
    } finally {
      setExporting(null)
    }
  }

  return (
    <>
      <PageHeader
        title="Team overview"
        description={`Performance for ${monthLabel(month)}`}
        actions={
          <>
            <MonthSelect value={month} onChange={setMonth} end={current} testId="overview-month" />
            <Button variant="outline" onClick={() => doExport('csv')} disabled={!!exporting || IS_DEMO} title={IS_DEMO ? 'Export works in the deployed app' : undefined}>
              <Download aria-hidden /> {exporting === 'csv' ? 'Exporting…' : 'CSV'}
            </Button>
            <Button variant="outline" onClick={() => doExport('xlsx')} disabled={!!exporting || IS_DEMO} title={IS_DEMO ? 'Export works in the deployed app' : undefined}>
              <FileSpreadsheet aria-hidden /> {exporting === 'xlsx' ? 'Exporting…' : 'Excel'}
            </Button>
          </>
        }
      />
      {(overview.error || exportError) && (
        <Alert tone="error" className="mb-4">
          {overview.error?.message ?? exportError}
        </Alert>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {o ? (
          <>
            <StatCard label="Total employees" value={o.total_employees} icon={Users} testId="stat-total" />
            <StatCard label="Submitted reports" value={o.submitted} icon={CheckCircle2} testId="stat-submitted" hint={o.total_employees ? `${Math.round((o.submitted / o.total_employees) * 100)}% of the team` : undefined} />
            <StatCard label="Missing reports" value={o.missing} icon={CircleDashed} testId="stat-missing" />
            <StatCard label="Average team achievement" value={pct(o.average_achievement)} icon={Gauge} testId="stat-average" hint="Average of submitted reports" />
          </>
        ) : (
          [0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-32" />)
        )}
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Team trend</CardTitle>
              <CardDescription>Average achievement of submitted reports, 6 months · dashed line is the 100% target</CardDescription>
            </div>
          </CardHeader>
          <CardContent className="pt-2">
            {trend.data ? (
              <TrendChart name="Team average" data={trend.data.map((t) => ({ label: monthShort(t), value: t.average, note: `${t.submitted} reports` }))} />
            ) : (
              <Skeleton className="h-[220px]" />
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Team achievement by KPI</CardTitle>
              <CardDescription>{monthLabel(month)} · dashed line is the 100% target</CardDescription>
            </div>
          </CardHeader>
          <CardContent className="pt-2">
            {o ? (
              <KpiBarChart data={o.kpi_averages.map((k) => ({ name: k.kpi_name, achievement: k.average_achievement, actual: k.total_actual, target: k.target }))} />
            ) : (
              <Skeleton className="h-[220px]" />
            )}
          </CardContent>
        </Card>
      </div>

      <Card className="mt-6">
        <CardHeader className="flex-col sm:flex-row sm:items-center">
          <div>
            <CardTitle>Employees</CardTitle>
            <CardDescription>{o ? `${rows.length} of ${o.rows.length} shown` : ' '}</CardDescription>
          </div>
          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" aria-hidden />
            <Input placeholder="Search name, ID or department" aria-label="Search employees" className="pl-9" value={query} onChange={(e) => setQuery(e.target.value)} />
          </div>
        </CardHeader>
        <CardContent className="px-0 pb-2">
          <Table data-testid="employees-table">
            <THead>
              <tr>
                <TH>Employee</TH>
                <TH>Employee ID</TH>
                <TH className="text-right">Overall achievement</TH>
                <TH>Submission status</TH>
                <TH>Last updated</TH>
                <TH>
                  <span className="sr-only">Actions</span>
                </TH>
              </tr>
            </THead>
            <TBody>
              {rows.map((r) => (
                <TR key={r.employee_id} data-testid={`row-${r.employee_id}`}>
                  <TD>
                    <div className="font-medium text-slate-900">{r.employee_name}</div>
                    <div className="text-xs text-slate-500">
                      {r.department}
                      {r.active_status === 'INACTIVE' && ' · inactive'}
                    </div>
                  </TD>
                  <TD className="tabular">{r.employee_id}</TD>
                  <TD className="text-right font-medium text-slate-900 tabular">{pct(r.overall)}</TD>
                  <TD>
                    <StatusBadge status={r.status} />
                  </TD>
                  <TD className="text-xs text-slate-500">{dateTime(r.updated_at)}</TD>
                  <TD className="text-right">
                    <Button asChild variant="ghost" size="sm">
                      <Link to={`/admin/employees/${encodeURIComponent(r.employee_id)}?month=${monthValue(month)}`}>
                        View details <ChevronRight aria-hidden />
                      </Link>
                    </Button>
                  </TD>
                </TR>
              ))}
              {o && rows.length === 0 && (
                <tr>
                  <TD colSpan={6} className="py-10 text-center text-slate-500">
                    No employees match your search.
                  </TD>
                </tr>
              )}
            </TBody>
          </Table>
        </CardContent>
      </Card>
    </>
  )
}
