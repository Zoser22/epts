import { CheckCircle2, Lock, Save, Send } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { api, ApiError } from '@/api/client'
import { scoreQuestion, softWarnings } from '@core/scoring'
import type { AnswerInput, QuestionnaireData } from '@core/types'
import { Q } from '@config/questions'
import { useAuth } from '@/auth/AuthProvider'
import { useApi } from '@/hooks/useApi'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Dialog } from '@/components/ui/dialog'
import { Input, Label } from '@/components/ui/input'
import { Alert, ErrorBox, PageHeader, Skeleton } from '@/components/ui/misc'
import { pct, periodLabel } from '@/lib/format'

type Form = Record<string, { a: string; b: string }>

const toForm = (d: QuestionnaireData): Form =>
  Object.fromEntries(d.questions.map((q) => {
    const a = d.view.answers.find((x) => x.question_id === q.question_id)
    return [q.question_id, { a: a?.value == null ? '' : String(a.value), b: a?.value_b == null ? '' : String(a.value_b) }]
  }))

const parse = (s: string) => (s.trim() === '' ? null : Number(s))

export function SubmitPage() {
  const { refresh } = useAuth()
  const { data, error, reload, setData } = useApi('getQuestionnaire', {})
  const [form, setForm] = useState<Form>({})
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ tone: 'success' | 'error'; text: string } | null>(null)
  const [fieldErr, setFieldErr] = useState<Record<string, string>>({})
  const [confirm, setConfirm] = useState(false)

  useEffect(() => {
    if (data) setForm(toForm(data))
  }, [data])

  const live = useMemo(() => {
    if (!data) return { pcts: {} as Record<string, number | null>, warnings: [] as string[], missing: [] as string[], invalid: [] as string[] }
    const pcts: Record<string, number | null> = {}
    const values: Record<string, { a: number | null; b: number | null }> = {}
    const missing: string[] = []
    const invalid: string[] = []
    for (const q of data.questions) {
      const f = form[q.question_id] ?? { a: '', b: '' }
      const a = parse(f.a)
      const b = q.input_type === 'ab' ? parse(f.b) : 0
      values[q.question_id] = { a, b }
      if (a === null || b === null) missing.push(q.question_id)
      else if (!Number.isFinite(a) || !Number.isFinite(b) || a < 0 || b < 0) invalid.push(q.question_id)
      pcts[q.question_id] = a === null || b === null || invalid.includes(q.question_id) ? null : scoreQuestion(q, a, b).pct
    }
    return { pcts, missing, invalid, warnings: softWarnings(values, Q) }
  }, [data, form])

  if (error) return <ErrorBox error={error} onRetry={reload} />
  if (!data) return <Skeleton className="h-96" />

  const editable = data.editable
  const buildAnswers = (): AnswerInput =>
    Object.fromEntries(
      data.questions
        .filter((q) => parse(form[q.question_id]?.a ?? '') !== null)
        .map((q) => [q.question_id, { a: parse(form[q.question_id].a)!, ...(q.input_type === 'ab' ? { b: parse(form[q.question_id].b) ?? 0 } : {}) }]),
    )

  const send = async (submit: boolean) => {
    setBusy(true)
    setMsg(null)
    setFieldErr({})
    setConfirm(false)
    try {
      const res = await api('saveAnswers', { periodId: data.period.period_id, answers: buildAnswers(), submit })
      setData(res)
      await refresh()
      setMsg({ tone: 'success', text: submit ? 'Submitted. Your results are ready on the dashboard.' : 'Draft saved. You can continue later.' })
    } catch (e) {
      if (e instanceof ApiError) {
        setFieldErr(e.fields ?? {})
        setMsg({ tone: 'error', text: e.message })
      } else setMsg({ tone: 'error', text: 'Something went wrong. Please try again' })
    } finally {
      setBusy(false)
    }
  }

  const complete = live.missing.length === 0 && live.invalid.length === 0

  return (
    <>
      <PageHeader title="Monthly questions" description={`Results of ${periodLabel(data.period.period_id)}. Enter the real numbers for last month.`} />
      {!editable && (
        <Alert tone="info" className="mb-4">
          <span className="flex items-center gap-2" data-testid="locked">
            <Lock className="size-4" aria-hidden /> {data.locked_reason ?? 'This month is read-only.'}
          </span>
        </Alert>
      )}
      <div className="space-y-4" data-testid="questionnaire">
        {data.questions.map((q, i) => {
          const f = form[q.question_id] ?? { a: '', b: '' }
          const p = live.pcts[q.question_id]
          const err = fieldErr[q.question_id]
          return (
            <Card key={q.question_id} className="p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold text-brand-700">Question {i + 1}</p>
                  <h2 className="font-medium text-slate-900">{q.text_en}</h2>
                  {q.hint && <p className="mt-0.5 text-xs text-slate-500">{q.hint}</p>}
                </div>
                <div className="text-right" aria-live="polite">
                  <p className="text-xl font-semibold tabular text-brand-700" data-testid={`live-${q.question_id}`}>{pct(p, 0)}</p>
                  <p className="text-[11px] text-slate-500">live</p>
                </div>
              </div>
              <div className={`mt-3 grid gap-3 ${q.input_type === 'ab' ? 'sm:grid-cols-2' : 'sm:max-w-xs'}`}>
                <div>
                  <Label htmlFor={`${q.question_id}-a`}>{q.label_a || 'Actual'} <span className="text-slate-400">(target {q.target})</span></Label>
                  <Input id={`${q.question_id}-a`} data-testid={`in-${q.question_id}-a`} inputMode="decimal" disabled={!editable || busy} value={f.a} aria-invalid={!!err} onChange={(e) => setForm({ ...form, [q.question_id]: { ...f, a: e.target.value } })} />
                </div>
                {q.input_type === 'ab' && (
                  <div>
                    <Label htmlFor={`${q.question_id}-b`}>{q.label_b} <span className="text-slate-400">(target {q.target_b})</span></Label>
                    <Input id={`${q.question_id}-b`} data-testid={`in-${q.question_id}-b`} inputMode="decimal" disabled={!editable || busy} value={f.b} aria-invalid={!!err} onChange={(e) => setForm({ ...form, [q.question_id]: { ...f, b: e.target.value } })} />
                  </div>
                )}
              </div>
              {live.invalid.includes(q.question_id) && <p className="mt-1 text-xs text-danger" role="alert">Enter a number, zero or more</p>}
              {err && <p className="mt-1 text-xs text-danger" role="alert">{err}</p>}
              {q.scoring === 'exact' && p !== null && p < 100 && <p className="mt-2 text-xs font-medium text-red-700">Defect: this number must equal {q.target}</p>}
            </Card>
          )
        })}
      </div>

      {live.warnings.length > 0 && (
        <div className="mt-4 space-y-2" data-testid="soft-warnings">
          {live.warnings.map((w) => <Alert key={w} tone="info">{w} You can still submit.</Alert>)}
        </div>
      )}
      {msg && <Alert tone={msg.tone} className="mt-4">{msg.text}</Alert>}

      {editable && (
        <div className="sticky bottom-20 z-20 mt-6 flex flex-wrap gap-3 rounded-2xl border border-slate-200/70 bg-white/95 p-3 shadow-lg backdrop-blur md:static md:border-0 md:bg-transparent md:p-0 md:shadow-none">
          <Button variant="outline" disabled={busy} onClick={() => send(false)} data-testid="save-draft"><Save /> Save draft</Button>
          <Button disabled={busy || !complete} onClick={() => setConfirm(true)} data-testid="submit"><Send /> Submit</Button>
          {!complete && <span className="self-center text-xs text-slate-500">Fill all questions to submit</span>}
        </div>
      )}

      <Dialog open={confirm} onOpenChange={setConfirm} title="Submit this month?" description="After you submit, only a manager can change your answers.">
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={() => setConfirm(false)}>Cancel</Button>
          <Button onClick={() => send(true)} disabled={busy} data-testid="confirm-submit"><CheckCircle2 /> Yes, submit</Button>
        </div>
      </Dialog>
    </>
  )
}
