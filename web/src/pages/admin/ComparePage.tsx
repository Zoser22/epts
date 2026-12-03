import { useEffect, useState } from 'react'
import type { MonthRef } from '@core/types'
import { CompareChart } from '@/components/charts/CompareChart'
import { SERIES } from '@/components/charts/theme'
import { MonthSelect } from '@/components/MonthSelect'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Select } from '@/components/ui/input'
import { Alert, EmptyState, PageHeader, Skeleton } from '@/components/ui/misc'
import { Table, TBody, TD, TH, THead, TR } from '@/components/ui/table'
import { useApi } from '@/hooks/useApi'
import { useCurrentMonth } from '@/hooks/usePeriod'
import { monthLabel, monthShort, pct } from '@/lib/format'
import { cn } from '@/lib/utils'

type Mode = 'employees' | 'months'

export function ComparePage() {
  const current = useCurrentMonth()
  const [mode, setMode] = useState<Mode>('employees')
  const [month, setMonth] = useState<MonthRef>(current)
  const [picked, setPicked] = useState<string[]>([])
  const [single, setSingle] = useState('')
  const [count, setCount] = useState(6)
  const employees = useApi('listEmployees', {})

  useEffect(() => {
    const active = employees.data?.filter((e) => e.active_status === 'ACTIVE') ?? []
    if (active.length && !picked.length) setPicked(active.slice(0, 3).map((e) => e.employee_id))
    if (active.length && !single) setSingle(active[0].employee_id)
  }, [employees.data, picked.length, single])

  const byEmployees = useApi('compareEmployees', mode === 'employees' && picked.length ? { employeeIds: picked, ...month } : null, [mode, picked.join(), month.month, month.year])
  const byMonths = useApi('compareMonths', mode === 'months' && single ? { employeeId: single, count } : null, [mode, single, count])
  const reports = (mode === 'employees' ? byEmployees.data : byMonths.data) ?? []
  const error = mode === 'employees' ? byEmployees.error : byMonths.error
  const loading = mode === 'employees' ? byEmployees.loading : byMonths.loading

  // KPI rows come from the union of KPIs in the reports, in order of first appearance.
  const kpis = [...new Map(reports.flatMap((r) => r.kpis.map((k) => [k.kpi_id, k.kpi_name] as const))).entries()]
  const seriesName = (r: (typeof reports)[number]) => (mode === 'employees' ? r.employee_name : monthShort(r))
  // The chart holds at most 5 series; the month view charts the most recent 5 and lists all in the table.
  const charted = mode === 'employees' ? reports : reports.slice(-5)
  const series = charted.map((r) => ({ name: seriesName(r), values: kpis.map(([id]) => r.kpis.find((k) => k.kpi_id === id)?.achievement ?? null) }))

  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : p.length >= 5 ? p : [...p, id]))

  return (
    <>
      <PageHeader title="Compare" description="Compare employees in one month, or one employee across months." />
      <div className="mb-4 inline-grid grid-cols-2 rounded-lg bg-slate-100 p-1 text-sm" role="tablist" aria-label="Comparison mode">
        {(['employees', 'months'] as const).map((m) => (
          <button key={m} role="tab" aria-selected={mode === m} onClick={() => setMode(m)} className={cn('rounded-md px-4 py-1.5 font-medium', mode === m ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500')}>
            {m === 'employees' ? 'Employees' : 'Months'}
          </button>
        ))}
      </div>

      <Card className="mb-6 p-5">
        {mode === 'employees' ? (
          <div className="space-y-4">
            <MonthSelect value={month} onChange={setMonth} end={current} />
            <fieldset>
              <legend className="mb-2 text-sm font-medium text-slate-700">Employees (up to 5)</legend>
              <div className="flex flex-wrap gap-2">
                {employees.data?.map((e) => {
                  const on = picked.includes(e.employee_id)
                  return (
                    <button
                      key={e.employee_id}
                      type="button"
                      aria-pressed={on}
                      onClick={() => toggle(e.employee_id)}
                      disabled={!on && picked.length >= 5}
                      className={cn('rounded-full border px-3 py-1 text-sm disabled:opacity-40', on ? 'border-brand-600 bg-brand-50 text-brand-700' : 'border-slate-200 text-slate-600 hover:bg-slate-50')}
                    >
                      {e.employee_name}
                    </button>
                  )
                })}
              </div>
            </fieldset>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-3">
            <Select aria-label="Employee" value={single} onChange={(e) => setSingle(e.target.value)}>
              {employees.data?.map((e) => (
                <option key={e.employee_id} value={e.employee_id}>
                  {e.employee_name} ({e.employee_id})
                </option>
              ))}
            </Select>
            <Select aria-label="Number of months" value={count} onChange={(e) => setCount(Number(e.target.value))}>
              {[3, 6, 12].map((n) => (
                <option key={n} value={n}>
                  Last {n} months
                </option>
              ))}
            </Select>
          </div>
        )}
      </Card>

      {error && <Alert tone="error">{error.message}</Alert>}
      {loading && !reports.length && <Skeleton className="h-80" />}
      {!loading && mode === 'employees' && !picked.length && <EmptyState title="Pick at least one employee" />}
      {reports.length > 0 && (
        <>
          <Card>
            <CardHeader>
              <div>
                <CardTitle>Achievement by KPI</CardTitle>
                <CardDescription>
                  {mode === 'employees' ? monthLabel(month) : `${reports[0].employee_name}${reports.length > 5 ? ', most recent 5 months charted' : ''}`} · dashed line is the 100% target
                </CardDescription>
              </div>
            </CardHeader>
            <CardContent>
              <CompareChart categories={kpis.map(([, name]) => name)} series={series} />
            </CardContent>
          </Card>
          <Card className="mt-6">
            <Table>
              <THead>
                <tr>
                  <TH>{mode === 'employees' ? 'Employee' : 'Month'}</TH>
                  {kpis.map(([id, name]) => (
                    <TH key={id} className="text-right">
                      {name}
                    </TH>
                  ))}
                  <TH className="text-right">Overall</TH>
                </tr>
              </THead>
              <TBody>
                {reports.map((r) => (
                  <TR key={`${r.employee_id}-${r.month}-${r.year}`}>
                    <TD className="font-medium text-slate-900">
                      <span className="inline-flex items-center gap-2">
                        {charted.includes(r) && <span className="size-2 rounded-full" style={{ background: SERIES[charted.indexOf(r)] }} aria-hidden />}
                        {mode === 'employees' ? r.employee_name : monthLabel(r)}
                      </span>
                      {!r.submitted && <span className="ml-2 text-xs font-normal text-slate-500">not submitted</span>}
                    </TD>
                    {kpis.map(([id]) => (
                      <TD key={id} className="text-right tabular">
                        {pct(r.kpis.find((k) => k.kpi_id === id)?.achievement)}
                      </TD>
                    ))}
                    <TD className="text-right font-semibold text-slate-900 tabular">{pct(r.overall)}</TD>
                  </TR>
                ))}
              </TBody>
            </Table>
          </Card>
        </>
      )}
    </>
  )
}
