import type { QuestionAverage } from '@core/types'
import { ProgressBar } from '@/components/kpi/ProgressBar'
import { pct, statusFor } from '@/lib/format'
import { useAuth } from '@/auth/AuthProvider'

/** Average % per question; with by_team it also shows each team beside the others. */
export function QuestionAverages({ rows }: { rows: QuestionAverage[] }) {
  const { session } = useAuth()
  const a = session?.settings.achieved_at, o = session?.settings.on_track_at
  return (
    <div className="space-y-4" data-testid="question-averages">
      {rows.map((r) => (
        <div key={r.question_id}>
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="font-medium text-slate-800">{r.question_id} · {r.text_en}</span>
            <span className="tabular font-semibold text-slate-900">{pct(r.average_pct, 0)}</span>
          </div>
          <ProgressBar className="mt-1" value={r.average_pct} status={statusFor(r.average_pct, a, o)} label={r.text_en} />
          {r.by_team && (
            <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-0.5 text-xs text-slate-500">
              {r.by_team.map((t) => (
                <span key={t.team_id}>{t.team_name}: <strong className="tabular text-slate-700">{pct(t.average_pct, 0)}</strong></span>
              ))}
            </div>
          )}
        </div>
      ))}
    </div>
  )
}
