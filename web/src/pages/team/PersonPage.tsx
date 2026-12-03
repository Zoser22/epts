import { ArrowLeft, Pencil, RotateCcw, Send } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'
import { api, ApiError } from '@/api/client'
import { can } from '@config/permissions'
import type { AnswerInput, PersonData } from '@core/types'
import { useAuth } from '@/auth/AuthProvider'
import { useApi } from '@/hooks/useApi'
import { useBase } from '@/hooks/useBase'
import { PeriodSelect } from '@/components/PeriodSelect'
import { PersonReport } from '@/components/kpi/PersonReport'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Dialog } from '@/components/ui/dialog'
import { Input, Label } from '@/components/ui/input'
import { Alert, ErrorBox, PageHeader, Skeleton } from '@/components/ui/misc'

/** One employee's report for a DM or Manager. Managers can also reopen or edit a submitted month. */
export function PersonPage() {
  const { id } = useParams()
  const { session } = useAuth()
  const base = useBase()
  const [period, setPeriod] = useState<string | undefined>()
  const { data, error, reload } = useApi('getPerson', { userId: id, periodId: period }, [id, period])
  const [note, setNote] = useState('')
  const [msg, setMsg] = useState<{ tone: 'success' | 'error'; text: string } | null>(null)
  const [editing, setEditing] = useState(false)
  const role = session?.role ?? 'employee'

  if (error) return <ErrorBox error={error} onRetry={reload} />
  if (!data || !id) return <Skeleton className="h-96" />
  const pid = data.view.period_id

  const run = async (fn: () => Promise<unknown>, ok: string) => {
    setMsg(null)
    try {
      await fn()
      setMsg({ tone: 'success', text: ok })
      reload()
    } catch (e) {
      setMsg({ tone: 'error', text: e instanceof ApiError ? e.message : 'Something went wrong' })
    }
  }

  return (
    <>
      <PageHeader
        title={data.view.full_name}
        description={`${data.view.user_id} · ${data.view.team_name}`}
        actions={<><Button asChild variant="outline" size="sm"><Link to={data.view.team_id && role === 'manager' ? `${base}/team/${data.view.team_id}` : base}><ArrowLeft /> Back</Link></Button><PeriodSelect periods={data.periods} value={period ?? pid} onChange={setPeriod} /></>}
      />
      {msg && <Alert tone={msg.tone} className="mb-4">{msg.text}</Alert>}
      {can(role, 'submissions:edit') && (
        <div className="mb-4 flex flex-wrap gap-2 no-print">
          {data.view.state === 'SUBMITTED' && (
            <Button variant="outline" size="sm" data-testid="reopen" onClick={() => run(() => api('reopenSubmission', { userId: id, periodId: pid, note: 'Reopened by manager' }), 'Reopened. The employee can edit and submit again.')}>
              <RotateCcw /> Reopen for the employee
            </Button>
          )}
          <Button variant="outline" size="sm" data-testid="edit-answers" onClick={() => setEditing(true)}><Pencil /> Edit answers</Button>
        </div>
      )}
      <PersonReport data={data} />
      {can(role, 'notes:write') && (
        <Card className="mt-6 no-print">
          <CardHeader><CardTitle>Add a note</CardTitle></CardHeader>
          <CardContent>
            <form className="flex flex-col gap-2 sm:flex-row" onSubmit={(e) => { e.preventDefault(); if (note.trim()) run(async () => { await api('addNote', { userId: id, periodId: pid, text: note }); setNote('') }, 'Note added') }}>
              <Input aria-label="Note" placeholder="Write a note about this month" value={note} maxLength={500} onChange={(e) => setNote(e.target.value)} />
              <Button type="submit"><Send /> Add</Button>
            </form>
          </CardContent>
        </Card>
      )}
      {editing && <EditDialog data={data} userId={id} onClose={() => setEditing(false)} onSaved={() => { setEditing(false); setMsg({ tone: 'success', text: 'Saved and written to the audit log.' }); reload() }} />}
    </>
  )
}

function EditDialog({ data, userId, onClose, onSaved }: { data: PersonData; userId: string; onClose: () => void; onSaved: () => void }) {
  const [vals, setVals] = useState<Record<string, { a: string; b: string }>>({})
  const [note, setNote] = useState('')
  const [err, setErr] = useState<string | null>(null)
  useEffect(() => {
    setVals(Object.fromEntries(data.questions.map((q) => {
      const a = data.view.answers.find((x) => x.question_id === q.question_id)
      return [q.question_id, { a: a?.value == null ? '' : String(a.value), b: a?.value_b == null ? '' : String(a.value_b) }]
    })))
  }, [data])
  const save = async () => {
    const answers: AnswerInput = {}
    for (const q of data.questions) {
      const v = vals[q.question_id]
      if (!v || v.a.trim() === '') continue
      answers[q.question_id] = { a: Number(v.a), ...(q.input_type === 'ab' ? { b: Number(v.b || 0) } : {}) }
    }
    try {
      await api('editSubmission', { userId, periodId: data.view.period_id, answers, note: note || undefined })
      onSaved()
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : 'Something went wrong')
    }
  }
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()} title="Edit answers" description="Every change is recorded in the audit log.">
      <div className="space-y-3">
        {data.questions.map((q) => (
          <div key={q.question_id} className="grid grid-cols-[1fr_6rem] items-center gap-2">
            <Label htmlFor={`e-${q.question_id}`}>{q.text_en}{q.input_type === 'ab' ? ` (${q.label_a})` : ''}</Label>
            <Input id={`e-${q.question_id}`} data-testid={`edit-${q.question_id}`} inputMode="decimal" value={vals[q.question_id]?.a ?? ''} onChange={(e) => setVals({ ...vals, [q.question_id]: { ...vals[q.question_id], a: e.target.value } })} />
            {q.input_type === 'ab' && (
              <>
                <Label htmlFor={`e-${q.question_id}-b`}>{q.label_b}</Label>
                <Input id={`e-${q.question_id}-b`} inputMode="decimal" value={vals[q.question_id]?.b ?? ''} onChange={(e) => setVals({ ...vals, [q.question_id]: { ...vals[q.question_id], b: e.target.value } })} />
              </>
            )}
          </div>
        ))}
        <Input aria-label="Reason" placeholder="Reason (optional)" value={note} onChange={(e) => setNote(e.target.value)} />
        {err && <Alert tone="error">{err}</Alert>}
        <div className="flex justify-end gap-2"><Button variant="outline" onClick={onClose}>Cancel</Button><Button onClick={save} data-testid="save-edit">Save</Button></div>
      </div>
    </Dialog>
  )
}
