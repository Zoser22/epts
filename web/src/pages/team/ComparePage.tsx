import { useState } from 'react'
import { useAuth } from '@/auth/AuthProvider'
import { useApi } from '@/hooks/useApi'
import { PeriodSelect } from '@/components/PeriodSelect'
import { ProgressBar } from '@/components/kpi/ProgressBar'
import { Card, CardContent } from '@/components/ui/card'
import { ErrorBox, PageHeader, Skeleton } from '@/components/ui/misc'
import { Table, TBody, TD, TH, THead, TR } from '@/components/ui/table'
import { pct, statusFor } from '@/lib/format'

/** Pick up to five people and see them side by side, question by question. */
export function ComparePage() {
  const { session } = useAuth()
  const [period, setPeriod] = useState<string | undefined>()
  const [picked, setPicked] = useState<string[]>([])
  const isManager = session?.role === 'manager'
  const team = useApi('getTeam', isManager ? null : { periodId: period }, [period])
  const overview = useApi('getOverview', isManager ? { periodId: period } : null, [period])
  const people = { error: team.error ?? overview.error, data: isManager ? overview.data?.employee_ranking : team.data?.rows }
  const periods = useApi('listPeriods', {})
  const result = useApi('compare', picked.length ? { userIds: picked, periodId: period } : null, [picked.join(','), period])
  if (people.error) return <ErrorBox error={people.error} />
  const employees = people.data ?? []
  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : p.length < 5 ? [...p, id] : p))
  const a = session?.settings.achieved_at, o = session?.settings.on_track_at
  const qs = result.data?.[0]?.answers ?? []
  return (
    <>
      <PageHeader title="Compare" description="Choose 2 to 5 employees." actions={periods.data && <PeriodSelect periods={periods.data} value={period ?? session?.current_period.period_id ?? ''} onChange={setPeriod} />} />
      {!people.data ? <Skeleton className="h-40" /> : (
        <div className="flex flex-wrap gap-2" data-testid="compare-picker">
          {employees.map((p) => (
            <button key={p.user_id} type="button" aria-pressed={picked.includes(p.user_id)} onClick={() => toggle(p.user_id)}
              className={`rounded-full border px-3 py-1.5 text-sm ${picked.includes(p.user_id) ? 'border-brand-500 bg-brand-50 text-brand-800' : 'border-slate-200 bg-white text-slate-600 hover:border-brand-300'}`}>
              {p.full_name}
            </button>
          ))}
        </div>
      )}
      {result.data && (
        <Card className="mt-6">
          <CardContent className="px-0 pb-2">
            <Table>
              <THead><TR><TH>Question</TH>{result.data.map((v) => <TH key={v.user_id}>{v.full_name}</TH>)}</TR></THead>
              <TBody data-testid="compare-rows">
                {qs.map((q, i) => (
                  <TR key={q.question_id}>
                    <TD className="font-medium">{q.question_id}</TD>
                    {result.data!.map((v) => {
                      const x = v.answers[i]
                      return <TD key={v.user_id} className="min-w-28"><span className="tabular font-semibold">{pct(x?.pct ?? null, 0)}</span><ProgressBar className="mt-1" value={x?.pct ?? null} status={statusFor(x?.pct ?? null, a, o)} label={`${v.full_name} ${q.question_id}`} /></TD>
                    })}
                  </TR>
                ))}
                <TR><TD className="font-semibold">Overall</TD>{result.data.map((v) => <TD key={v.user_id} className="tabular font-bold">{pct(v.overall)}</TD>)}</TR>
              </TBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </>
  )
}
