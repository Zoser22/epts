import type { MonthReport, TrendPoint } from '@core/types'
import { KpiBarChart } from '@/components/charts/KpiBarChart'
import { TrendChart } from '@/components/charts/TrendChart'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Alert, EmptyState } from '@/components/ui/misc'
import { dateTime, monthLabel, monthShort, pct, STATUS } from '@/lib/format'
import { KpiCard } from './KpiCard'
import { StatusBadge } from './StatusBadge'

/** One employee's month: overall figure, trend, KPI cards and the KPI chart. Used by employees and admins. */
export function ReportView({ report, previous, trend, emptyText }: { report: MonthReport; previous?: MonthReport | null; trend?: TrendPoint[]; emptyText?: string }) {
  const prevById = new Map(previous?.kpis.map((k) => [k.kpi_id, k]))
  return (
    <div className="space-y-6">
      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="p-5">
          <p className="text-sm text-slate-500">Overall achievement</p>
          <p className={`mt-2 text-4xl font-semibold tracking-tight tabular ${report.submitted ? 'text-slate-900' : 'text-slate-400'}`} data-testid="overall-achievement">
            {pct(report.overall)}
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <StatusBadge status={report.status} />
            {previous?.overall != null && report.overall != null && (
              <span className={`text-xs font-medium tabular ${report.overall >= previous.overall ? 'text-green-700' : 'text-red-700'}`}>
                {report.overall >= previous.overall ? '+' : ''}
                {(report.overall - previous.overall).toFixed(1)} pts vs {monthShort(previous)}
              </span>
            )}
          </div>
          <dl className="mt-4 space-y-1 border-t border-slate-100 pt-3 text-xs text-slate-500">
            <div className="flex justify-between gap-2">
              <dt>First submitted</dt>
              <dd className="text-slate-700">{dateTime(report.submission_date)}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt>Last updated</dt>
              <dd className="text-slate-700">{dateTime(report.updated_at)}</dd>
            </div>
          </dl>
        </Card>
        {trend && (
          <Card className="lg:col-span-2">
            <CardHeader>
              <div>
                <CardTitle>Monthly progress</CardTitle>
                <CardDescription>Overall achievement, last {trend.length} months · dashed line is the 100% target</CardDescription>
              </div>
            </CardHeader>
            <CardContent className="pt-2">
              <TrendChart data={trend.map((t) => ({ label: monthShort(t), value: t.overall, note: t.overall === null ? 'Not submitted' : undefined }))} height={200} />
            </CardContent>
          </Card>
        )}
      </div>

      {!report.submitted && emptyText && <Alert tone="info">{emptyText}</Alert>}

      {report.kpis.length === 0 ? (
        <EmptyState title="No KPIs">No KPIs were recorded for {monthLabel(report)}.</EmptyState>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {report.kpis.map((k) => (
            <KpiCard key={k.kpi_id} kpi={k} previous={prevById.get(k.kpi_id)} />
          ))}
        </div>
      )}

      {report.submitted && (
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Achievement by KPI</CardTitle>
              <CardDescription>
                {monthLabel(report)} · dashed line is the 100% target · <span className={STATUS[report.status].text}>{STATUS[report.status].label}</span>
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            <KpiBarChart data={report.kpis.map((k) => ({ name: k.kpi_name, achievement: k.achievement, actual: k.actual, target: k.target }))} />
          </CardContent>
        </Card>
      )}
    </div>
  )
}

export function ReportSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading">
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="h-44 animate-pulse rounded-xl bg-slate-200/70" />
        <div className="h-44 animate-pulse rounded-xl bg-slate-200/70 lg:col-span-2" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-36 animate-pulse rounded-xl bg-slate-200/70" />
        ))}
      </div>
    </div>
  )
}
