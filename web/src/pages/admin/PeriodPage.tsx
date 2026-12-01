import { useEffect, useState } from 'react'
import { ArrowRight, Lock, LockOpen } from 'lucide-react'
import type { MonthRef, PeriodStatus } from '@core/types'
import { api, ApiError } from '@/api/client'
import { useAuth } from '@/auth/AuthProvider'
import { MonthSelect } from '@/components/MonthSelect'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Dialog } from '@/components/ui/dialog'
import { Alert, PageHeader, Skeleton } from '@/components/ui/misc'
import { useApi } from '@/hooks/useApi'
import { monthLabel } from '@/lib/format'

const next = (m: MonthRef): MonthRef => (m.month === 12 ? { month: 1, year: m.year + 1 } : { month: m.month + 1, year: m.year })

export function PeriodPage() {
  const { refresh } = useAuth()
  const { data, error, loading, setData } = useApi('getPeriod', {})
  const [month, setMonth] = useState<MonthRef | null>(null)
  const [confirm, setConfirm] = useState<null | { month: MonthRef; status: PeriodStatus; title: string; body: string }>(null)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ tone: 'success' | 'error'; text: string } | null>(null)

  useEffect(() => {
    if (data) setMonth({ month: data.current_reporting_month, year: data.current_reporting_year })
  }, [data])

  const apply = async () => {
    if (!confirm) return
    setBusy(true)
    try {
      const s = await api('setReportingPeriod', { ...confirm.month, status: confirm.status })
      setData(s)
      await refresh()
      setMsg({ tone: 'success', text: `${monthLabel(confirm.month)} is now ${confirm.status === 'OPEN' ? 'open' : 'closed'}.` })
    } catch (e) {
      setMsg({ tone: 'error', text: e instanceof ApiError ? e.message : 'Could not update the period' })
    } finally {
      setBusy(false)
      setConfirm(null)
    }
  }

  const current = data ? { month: data.current_reporting_month, year: data.current_reporting_year } : null
  const isOpen = data?.reporting_period_status === 'OPEN'

  return (
    <>
      <PageHeader title="Reporting period" description="Employees can submit and update only the current month, and only while it is open. Every other month is read-only." />
      {error && <Alert tone="error">{error.message}</Alert>}
      {msg && (
        <Alert tone={msg.tone} className="mb-4">
          {msg.text}
        </Alert>
      )}
      {loading && !data && <Skeleton className="h-48" />}
      {current && month && (
        <div className="grid gap-4 lg:grid-cols-2">
          <Card className="p-6">
            <p className="text-sm text-slate-500">Current reporting month</p>
            <p className="mt-2 text-3xl font-semibold tracking-tight text-slate-900" data-testid="period-month">
              {monthLabel(current)}
            </p>
            <span className={`mt-3 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${isOpen ? 'bg-green-50 text-green-700' : 'bg-slate-100 text-slate-600'}`} data-testid="period-status">
              {isOpen ? <LockOpen className="size-3.5" aria-hidden /> : <Lock className="size-3.5" aria-hidden />}
              {isOpen ? 'Open for submissions' : 'Closed'}
            </span>
            <div className="mt-6 flex flex-wrap gap-2">
              {isOpen ? (
                <Button variant="outline" onClick={() => setConfirm({ month: current, status: 'CLOSED', title: `Close ${monthLabel(current)}?`, body: 'Employees will no longer be able to submit or change this month.' })}>
                  <Lock aria-hidden /> Close month
                </Button>
              ) : (
                <Button variant="outline" onClick={() => setConfirm({ month: current, status: 'OPEN', title: `Reopen ${monthLabel(current)}?`, body: 'Employees will be able to submit and update this month again.' })}>
                  <LockOpen aria-hidden /> Reopen month
                </Button>
              )}
              <Button onClick={() => setConfirm({ month: next(current), status: 'OPEN', title: `Start ${monthLabel(next(current))}?`, body: `${monthLabel(current)} becomes read-only for employees, and ${monthLabel(next(current))} opens for submissions.` })}>
                Close and start {monthLabel(next(current))} <ArrowRight aria-hidden />
              </Button>
            </div>
          </Card>
          <Card className="p-6">
            <p className="text-sm font-medium text-slate-900">Set a different month</p>
            <p className="mt-1 text-sm text-slate-500">Use this to correct the period, for example to reopen last month for late entries.</p>
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <MonthSelect value={month} onChange={setMonth} end={next(current)} count={24} />
              <Button variant="subtle" onClick={() => setConfirm({ month, status: 'OPEN', title: `Open ${monthLabel(month)}?`, body: 'This becomes the only month employees can submit or edit.' })}>
                Open this month
              </Button>
            </div>
          </Card>
        </div>
      )}
      <Dialog open={!!confirm} onOpenChange={(o) => !o && setConfirm(null)} title={confirm?.title ?? ''} description={confirm?.body}>
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={() => setConfirm(null)}>
            Cancel
          </Button>
          <Button onClick={apply} disabled={busy}>
            {busy ? 'Saving…' : 'Confirm'}
          </Button>
        </div>
      </Dialog>
    </>
  )
}
