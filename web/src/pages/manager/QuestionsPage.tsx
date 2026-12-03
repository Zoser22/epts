import { Pencil, Plus } from 'lucide-react'
import { useState } from 'react'
import { api, ApiError } from '@/api/client'
import type { InputType, QuestionRecord, ScoringType } from '@core/types'
import { useApi } from '@/hooks/useApi'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Dialog } from '@/components/ui/dialog'
import { Input, Label, Select } from '@/components/ui/input'
import { Alert, ErrorBox, PageHeader, Skeleton } from '@/components/ui/misc'
import { Table, TBody, TD, TH, THead, TR } from '@/components/ui/table'

const SCORING: Record<ScoringType, string> = { ratio: 'Actual / target (no limit)', capped: 'Actual / target (max 100%)', exact: 'Exact (Defect if different)' }

export function QuestionsPage() {
  const { data, error, reload } = useApi('listQuestions', {})
  const [edit, setEdit] = useState<{ q: QuestionRecord | null } | null>(null)
  if (error) return <ErrorBox error={error} onRetry={reload} />
  if (!data) return <Skeleton className="h-64" />
  return (
    <>
      <PageHeader title="Questions" description="Targets and weights apply to the months entered after you save. Past months keep their own targets." actions={<Button onClick={() => setEdit({ q: null })}><Plus /> Add question</Button>} />
      <Card><CardContent className="px-0 pb-2">
        <Table className="min-w-[760px]">
          <THead><TR><TH>#</TH><TH>Question</TH><TH>Target</TH><TH>Scoring</TH><TH>Weight</TH><TH>Status</TH><TH className="text-right">Edit</TH></TR></THead>
          <TBody data-testid="questions">
            {data.map((q) => (
              <TR key={q.question_id}>
                <TD className="font-mono text-xs">{q.question_id}</TD>
                <TD className="font-medium">{q.text_en}<div className="text-xs font-normal text-slate-500">{q.hint}</div></TD>
                <TD className="tabular">{q.input_type === 'ab' ? `${q.target} + ${q.target_b}` : q.target}</TD>
                <TD className="text-xs">{SCORING[q.scoring]}</TD><TD>{q.weight}</TD>
                <TD>{q.active_status === 'ACTIVE' ? 'Active' : 'Hidden'}</TD>
                <TD className="text-right"><Button size="icon" variant="ghost" aria-label={`Edit ${q.question_id}`} onClick={() => setEdit({ q })}><Pencil /></Button></TD>
              </TR>
            ))}
          </TBody>
        </Table>
      </CardContent></Card>
      {edit && <QuestionDialog q={edit.q} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); reload() }} />}
    </>
  )
}

function QuestionDialog({ q, onClose, onSaved }: { q: QuestionRecord | null; onClose: () => void; onSaved: () => void }) {
  const [f, setF] = useState({ text_en: q?.text_en ?? '', hint: q?.hint ?? '', input_type: (q?.input_type ?? 'single') as InputType, label_a: q?.label_a ?? 'Actual', label_b: q?.label_b ?? '', target: String(q?.target ?? ''), target_b: String(q?.target_b ?? 0), scoring: (q?.scoring ?? 'ratio') as ScoringType, weight: String(q?.weight ?? 1), active: q?.active_status ?? 'ACTIVE' })
  const [err, setErr] = useState<string | null>(null)
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value })
  const save = async () => {
    try {
      await api('saveQuestion', { isNew: !q, question: { ...(q ?? {}), question_id: q?.question_id, text_en: f.text_en, hint: f.hint, input_type: f.input_type, label_a: f.label_a, label_b: f.label_b, target: Number(f.target), target_b: Number(f.target_b), scoring: f.scoring, weight: Number(f.weight), active_status: f.active as 'ACTIVE' | 'INACTIVE' } })
      onSaved()
    } catch (e) { setErr(e instanceof ApiError ? e.message : 'Something went wrong') }
  }
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()} title={q ? `Edit ${q.question_id}` : 'Add question'}>
      <div className="space-y-3">
        <div><Label htmlFor="q-text">Question (English)</Label><Input id="q-text" value={f.text_en} onChange={set('text_en')} /></div>
        <div><Label htmlFor="q-hint">Hint</Label><Input id="q-hint" value={f.hint} onChange={set('hint')} /></div>
        <div className="grid grid-cols-2 gap-3">
          <div><Label htmlFor="q-type">Boxes</Label><Select id="q-type" className="w-full" value={f.input_type} onChange={set('input_type')}><option value="single">One number</option><option value="ab">Two numbers (A + B)</option></Select></div>
          <div><Label htmlFor="q-scoring">Scoring</Label><Select id="q-scoring" className="w-full" value={f.scoring} onChange={set('scoring')}>{(Object.keys(SCORING) as ScoringType[]).map((s) => <option key={s} value={s}>{SCORING[s]}</option>)}</Select></div>
          <div><Label htmlFor="q-la">Label A</Label><Input id="q-la" value={f.label_a} onChange={set('label_a')} /></div>
          <div><Label htmlFor="q-lb">Label B</Label><Input id="q-lb" disabled={f.input_type === 'single'} value={f.label_b} onChange={set('label_b')} /></div>
          <div><Label htmlFor="q-t">Target</Label><Input id="q-t" inputMode="decimal" value={f.target} onChange={set('target')} /></div>
          <div><Label htmlFor="q-tb">Target B</Label><Input id="q-tb" inputMode="decimal" disabled={f.input_type === 'single'} value={f.target_b} onChange={set('target_b')} /></div>
          <div><Label htmlFor="q-w">Weight</Label><Input id="q-w" inputMode="decimal" value={f.weight} onChange={set('weight')} /></div>
          <div><Label htmlFor="q-s">Status</Label><Select id="q-s" className="w-full" value={f.active} onChange={set('active')}><option value="ACTIVE">Active</option><option value="INACTIVE">Hidden</option></Select></div>
        </div>
        {err && <Alert tone="error">{err}</Alert>}
        <div className="flex justify-end gap-2"><Button variant="outline" onClick={onClose}>Cancel</Button><Button onClick={save} data-testid="save-question">Save</Button></div>
      </div>
    </Dialog>
  )
}
