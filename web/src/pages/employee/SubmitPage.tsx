import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { ArrowLeft, Lock } from 'lucide-react'
import { achievementPct, overallPct, statusFor } from '@core/achievement'
import { api, ApiError } from '@/api/client'
import { ProgressBar } from '@/components/kpi/ProgressBar'
import { StatusBadge } from '@/components/kpi/StatusBadge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { FieldError, Input } from '@/components/ui/input'
import { Alert, PageHeader, Skeleton } from '@/components/ui/misc'
import { useApi } from '@/hooks/useApi'
import { monthLabel, num, pct } from '@/lib/format'

const parse = (v: string): number | null => (/^\d+$/.test(v.trim()) ? Number(v.trim()) : null)

export function SubmitPage() {
  const navigate = useNavigate()
  const { data, error, loading } = useApi('getMyDashboard', {})
  const [values, setValues] = useState<Record<string, string>>({})
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const report = data?.report
  useEffect(() => {
    if (report) setValues(Object.fromEntries(report.kpis.map((k) => [k.kpi_id, k.actual === null ? '' : String(k.actual)])))
  }, [report])

  const preview = useMemo(() => {
    const rows = (report?.kpis ?? []).map((k) => {
      const n = parse(values[k.kpi_id] ?? '')
      const achievement = n === null ? null : achievementPct(n, k.target)
      return { ...k, achievement, status: statusFor(achievement) }
    })
    const overall = overallPct(rows)
    return { rows, overall, status: statusFor(overall) }
  }, [report, values])

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!report) return
    const errs: Record<string, string> = {}
    const actuals: Record<string, number> = {}
    for (const k of report.kpis) {
      const raw = (values[k.kpi_id] ?? '').trim()
      if (raw === '') errs[k.kpi_id] = 'Required'
      else if (parse(raw) === null) errs[k.kpi_id] = 'Enter a whole number, 0 or more'
      else if (Number(raw) > 1_000_000) errs[k.kpi_id] = 'Must be 1,000,000 or less'
      else actuals[k.kpi_id] = Number(raw)
    }
    setErrors(errs)
    if (Object.keys(errs).length) {
      setFormError('Please fill in every KPI with a whole number.')
      return
    }
    setFormError(null)
    setSaving(true)
    try {
      await api('submitMyReport', { actuals })
      navigate('/dashboard', { replace: true, state: { saved: true } })
    } catch (err) {
      if (err instanceof ApiError) {
        setFormError(err.message)
        if (err.fields) setErrors(err.fields)
      } else setFormError('Could not save. Please try again')
    } finally {
      setSaving(false)
    }
  }

  const month = report ? monthLabel(report) : ''
  return (
    <>
      <Link to="/dashboard" className="mb-4 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800">
        <ArrowLeft className="size-4" aria-hidden /> Dashboard
      </Link>
      <PageHeader
        title={report?.submitted ? 'Update monthly performance' : 'Submit monthly performance'}
        description={report ? `${month} · enter your actual numbers for each KPI. You can update them while the month is open.` : undefined}
      />
      {error && <Alert tone="error">{error.message}</Alert>}
      {loading && !data && <Skeleton className="h-80" />}
      {report && !report.editable && (
        <Alert tone="info">
          <span className="inline-flex items-center gap-1.5">
            <Lock className="size-4" aria-hidden /> The {month} period is closed, so this report is read-only.
          </span>
        </Alert>
      )}
      {report && (
        <form onSubmit={submit} noValidate className="pb-24">
          <Card className="divide-y divide-slate-100">
            {preview.rows.map((k) => (
              <div key={k.kpi_id} className="grid gap-4 p-5 sm:grid-cols-[1fr_180px_200px] sm:items-center">
                <div>
                  <label htmlFor={`kpi-${k.kpi_id}`} className="text-sm font-semibold text-slate-900">
                    {k.kpi_name}
                  </label>
                  {k.description && <p className="mt-0.5 text-xs text-slate-500">{k.description}</p>}
                  <p className="mt-1 text-xs text-slate-500 tabular">Target {num(k.target)}</p>
                </div>
                <div>
                  <Input
                    id={`kpi-${k.kpi_id}`}
                    name={k.kpi_id}
                    inputMode="numeric"
                    pattern="[0-9]*"
                    placeholder="0"
                    className="tabular text-right"
                    value={values[k.kpi_id] ?? ''}
                    disabled={!report.editable || saving}
                    aria-invalid={!!errors[k.kpi_id]}
                    aria-describedby={errors[k.kpi_id] ? `err-${k.kpi_id}` : undefined}
                    onChange={(e) => {
                      setValues((v) => ({ ...v, [k.kpi_id]: e.target.value }))
                      if (errors[k.kpi_id]) setErrors(({ [k.kpi_id]: _, ...rest }) => rest)
                    }}
                  />
                  <FieldError id={`err-${k.kpi_id}`}>{errors[k.kpi_id]}</FieldError>
                </div>
                <div>
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-semibold text-slate-900 tabular" data-testid={`preview-${k.kpi_id}`}>
                      {pct(k.achievement)}
                    </span>
                    {k.achievement !== null && <StatusBadge status={k.status} />}
                  </div>
                  <ProgressBar className="mt-2" value={k.achievement} status={k.status} label={`${k.kpi_name} preview`} />
                </div>
              </div>
            ))}
          </Card>
          {formError && (
            <Alert tone="error" className="mt-4">
              {formError}
            </Alert>
          )}
          <div className="fixed inset-x-0 bottom-[62px] z-20 border-t border-slate-200 bg-white/95 backdrop-blur md:bottom-0 md:left-60">
            <div className="mx-auto flex max-w-[1200px] items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
              <div className="flex items-center gap-3 text-sm">
                <span className="text-slate-500">Overall</span>
                <span className="text-lg font-semibold text-slate-900 tabular" data-testid="preview-overall">
                  {pct(preview.overall)}
                </span>
                {preview.overall !== null && <StatusBadge status={preview.status} className="hidden sm:inline-flex" />}
              </div>
              <Button type="submit" disabled={!report.editable || saving}>
                {saving ? 'Saving…' : report.submitted ? 'Save changes' : 'Submit'}
              </Button>
            </div>
          </div>
        </form>
      )}
    </>
  )
}
