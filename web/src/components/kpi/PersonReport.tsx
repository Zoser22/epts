import { AlertTriangle, Info, MessageSquare, Trophy } from 'lucide-react'
import type { PersonData, QuestionView } from '@core/types'
import { TrendChart } from '@/components/charts/TrendChart'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Alert } from '@/components/ui/misc'
import { ProgressBar } from '@/components/kpi/ProgressBar'
import { StatusBadge } from '@/components/kpi/StatusBadge'
import { StateBadge } from '@/components/kpi/StateBadge'
import { dateTime, pct, periodLabel, periodShort, STATUS } from '@/lib/format'
import { useAuth } from '@/auth/AuthProvider'

const fmt = (n: number | null) => (n === null ? '—' : n.toLocaleString('en-US'))

/** One person's month: overall, every question, the 120% explanation, notes and the trend. Used by all three roles. */
export function PersonReport({ data, heading }: { data: PersonData; heading?: boolean }) {
  const { session } = useAuth()
  const cap = session?.settings.overall_cap ?? 120
  const { view } = data
  const qOf = (id: string): QuestionView | undefined => data.questions.find((q) => q.question_id === id)
  const submitted = view.state === 'SUBMITTED'
  const prev = data.previous

  return (
    <div className="space-y-6" data-testid="person-report">
      {heading && (
        <div>
          <h2 className="text-xl font-semibold text-slate-900">{view.full_name}</h2>
          <p className="text-sm text-slate-500">
            {view.user_id} · {view.team_name} · {periodLabel(view.period_id)}
          </p>
        </div>
      )}

      <Card className="p-5 sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm text-slate-500">Overall performance · {periodLabel(view.period_id)}</p>
            <p className={`mt-1 text-5xl font-bold tracking-tight tabular ${STATUS[view.status].text}`} data-testid="overall">
              {pct(view.overall)}
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <StatusBadge status={view.status} />
              <StateBadge state={view.state} />
              {view.reopened && <span className="text-xs font-medium text-brand-700">Reopened by a manager</span>}
            </div>
          </div>
          <div className="flex flex-col gap-2 text-sm text-slate-600 sm:items-end">
            {prev && (
              <p data-testid="vs-prev">
                Previous month ({periodShort(prev.period_id)}): <strong className="tabular">{pct(prev.overall)}</strong>
                {view.overall !== null && prev.overall !== null && (
                  <span className={view.overall >= prev.overall ? 'ml-1 text-green-700' : 'ml-1 text-red-700'}>
                    ({view.overall >= prev.overall ? '+' : ''}
                    {(view.overall - prev.overall).toFixed(1)})
                  </span>
                )}
              </p>
            )}
            {data.rank && (
              <p className="flex items-center gap-1.5" data-testid="rank">
                <Trophy className="size-4 text-amber-brand" aria-hidden />
                Rank in your team: <strong>{data.rank.position}</strong> of {data.rank.of}
              </p>
            )}
            {submitted && <p className="text-xs text-slate-500">Submitted {dateTime(view.submitted_at)}</p>}
          </div>
        </div>
        <div className="mt-4">
          <ProgressBar value={view.overall} status={view.status} label="Overall performance" />
          <p className="mt-1.5 text-xs text-slate-500">
            Achieved from {session?.settings.achieved_at ?? 100}% · On track from {session?.settings.on_track_at ?? 80}%
          </p>
        </div>
      </Card>

      {view.capped.length > 0 && (
        <Alert tone="info">
          <div data-testid="capped-note">
            <p className="font-medium">Why your overall can be lower than a question result</p>
            <ul className="mt-1 list-disc space-y-0.5 pl-4">
              {view.capped.map((c) => (
                <li key={c.question_id}>
                  {c.text_en.replace(/\?$/, '')}: {pct(c.pct, 0)}, counted as {pct(c.counted, 0)} in the overall score.
                </li>
              ))}
            </ul>
            <p className="mt-1 text-xs">The real percentage stays visible. Only the overall average limits each question to {cap}%, so one very high result cannot hide the others.</p>
          </div>
        </Alert>
      )}
      {view.warnings.map((w) => (
        <Alert key={w} tone="error">
          {w}
        </Alert>
      ))}

      <div className="grid gap-4 md:grid-cols-2" data-testid="question-cards">
        {view.answers.map((a) => {
          const q = qOf(a.question_id)
          const status = a.pct === null ? 'NOT_SUBMITTED' : a.pct >= (session?.settings.achieved_at ?? 100) ? 'ACHIEVED' : a.pct >= (session?.settings.on_track_at ?? 80) ? 'ON_TRACK' : 'BELOW_TARGET'
          return (
            <Card key={a.question_id} className="p-5" data-testid={`q-${a.question_id}`}>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold text-brand-700">{a.question_id}</p>
                  <h3 className="text-sm font-medium text-slate-900">{q?.text_en}</h3>
                </div>
                <p className={`text-2xl font-semibold tabular ${STATUS[status].text}`}>{pct(a.pct, 0)}</p>
              </div>
              <div className="mt-3">
                <ProgressBar value={a.pct} status={status} label={q?.text_en ?? a.question_id} />
              </div>
              <p className="mt-2 text-xs text-slate-500 tabular">
                {q?.input_type === 'ab' ? (
                  <>
                    {q.label_a}: {fmt(a.value)} / {fmt(a.target)} ({pct(a.pct_a, 0)}) · {q.label_b}: {fmt(a.value_b)} / {fmt(a.target_b)} ({pct(a.pct_b, 0)})
                  </>
                ) : (
                  <>
                    Actual {fmt(a.value)} · Target {fmt(a.target)}
                  </>
                )}
              </p>
              {a.flag === 'DEFECT' && (
                <p className="mt-2 flex items-center gap-1 text-xs font-medium text-red-700">
                  <AlertTriangle className="size-3.5" aria-hidden /> Defect: this question must stay at its exact target
                </p>
              )}
              {a.pct !== null && a.counted_pct !== null && a.counted_pct < a.pct && (
                <p className="mt-2 flex items-center gap-1 text-xs text-brand-700">
                  <Info className="size-3.5" aria-hidden /> Counted as {pct(a.counted_pct, 0)} in the overall score
                </p>
              )}
            </Card>
          )
        })}
      </div>

      {data.trend.length > 1 && (
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Overall by month</CardTitle>
              <CardDescription>Dashed line = 100% target</CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            <TrendChart data={data.trend.map((t) => ({ label: periodShort(t.period_id), value: t.overall }))} />
          </CardContent>
        </Card>
      )}

      {data.notes.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <MessageSquare className="size-4" aria-hidden /> Notes
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {data.notes.map((n) => (
              <div key={n.note_id} className="rounded-lg bg-slate-50 px-3 py-2 text-sm">
                <p className="text-slate-800">{n.text}</p>
                <p className="mt-0.5 text-xs text-slate-500">
                  {n.author_name} · {n.type === 'note' ? 'Note' : n.type === 'reopen' ? 'Reopened' : 'Edited'} · {periodShort(n.period_id)} · {dateTime(n.created_at)}
                </p>
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  )
}
