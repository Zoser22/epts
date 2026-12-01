import { useState, type FormEvent } from 'react'
import { Pencil, Plus } from 'lucide-react'
import type { Kpi } from '@core/types'
import { api, ApiError } from '@/api/client'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Dialog } from '@/components/ui/dialog'
import { FieldError, Input, Label, Select } from '@/components/ui/input'
import { Alert, PageHeader, Skeleton } from '@/components/ui/misc'
import { Table, TBody, TD, TH, THead, TR } from '@/components/ui/table'
import { useApi } from '@/hooks/useApi'
import { num } from '@/lib/format'

type Draft = { kpi_id?: string; kpi_name: string; description: string; target: string; active_status: Kpi['active_status']; sort_order: string }
const blank: Draft = { kpi_name: '', description: '', target: '', active_status: 'ACTIVE', sort_order: '' }

export function KpisPage() {
  const { data, error, loading, reload } = useApi('listKpis', {})
  const [draft, setDraft] = useState<Draft | null>(null)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const open = (k?: Kpi) => {
    setErrors({})
    setFormError(null)
    setDraft(k ? { ...k, target: String(k.target), sort_order: String(k.sort_order) } : { ...blank, sort_order: String((data?.length ?? 0) + 1) })
  }

  const save = async (e: FormEvent) => {
    e.preventDefault()
    if (!draft) return
    const errs: Record<string, string> = {}
    if (!draft.kpi_name.trim()) errs.kpi_name = 'Required'
    if (!/^\d+(\.\d+)?$/.test(draft.target.trim())) errs.target = 'Enter a number, 0 or more'
    if (draft.sort_order && !/^\d+$/.test(draft.sort_order)) errs.sort_order = 'Whole number'
    setErrors(errs)
    if (Object.keys(errs).length) return
    setSaving(true)
    try {
      await api('saveKpi', {
        kpi: {
          ...(draft.kpi_id ? { kpi_id: draft.kpi_id } : {}),
          kpi_name: draft.kpi_name.trim(),
          description: draft.description.trim(),
          target: Number(draft.target),
          active_status: draft.active_status,
          ...(draft.sort_order ? { sort_order: Number(draft.sort_order) } : {}),
        },
      })
      setDraft(null)
      reload()
    } catch (err) {
      setFormError(err instanceof ApiError ? err.message : 'Could not save')
      if (err instanceof ApiError && err.fields) setErrors(err.fields)
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      <PageHeader
        title="KPIs"
        description="Every employee reports on the same active KPIs. Changing a target updates the open month only; closed months keep the target they had."
        actions={
          <Button onClick={() => open()}>
            <Plus aria-hidden /> Add KPI
          </Button>
        }
      />
      {error && <Alert tone="error">{error.message}</Alert>}
      {loading && !data ? (
        <Skeleton className="h-64" />
      ) : (
        <Card>
          <Table>
            <THead>
              <tr>
                <TH>Order</TH>
                <TH>KPI</TH>
                <TH className="text-right">Monthly target</TH>
                <TH>Status</TH>
                <TH>
                  <span className="sr-only">Actions</span>
                </TH>
              </tr>
            </THead>
            <TBody>
              {data?.map((k) => (
                <TR key={k.kpi_id}>
                  <TD className="tabular text-slate-500">{k.sort_order}</TD>
                  <TD>
                    <div className="font-medium text-slate-900">{k.kpi_name}</div>
                    <div className="text-xs text-slate-500">{k.description || '—'}</div>
                  </TD>
                  <TD className="text-right font-medium tabular text-slate-900">{num(k.target)}</TD>
                  <TD>
                    <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${k.active_status === 'ACTIVE' ? 'bg-green-50 text-green-700' : 'bg-slate-100 text-slate-600'}`}>{k.active_status === 'ACTIVE' ? 'Active' : 'Inactive'}</span>
                  </TD>
                  <TD className="text-right">
                    <Button variant="ghost" size="sm" onClick={() => open(k)} aria-label={`Edit ${k.kpi_name}`}>
                      <Pencil aria-hidden /> Edit
                    </Button>
                  </TD>
                </TR>
              ))}
            </TBody>
          </Table>
        </Card>
      )}

      <Dialog open={!!draft} onOpenChange={(o) => !o && setDraft(null)} title={draft?.kpi_id ? 'Edit KPI' : 'Add KPI'}>
        {draft && (
          <form onSubmit={save} className="space-y-4" noValidate>
            <div className="space-y-1.5">
              <Label htmlFor="kpi-name">Name</Label>
              <Input id="kpi-name" value={draft.kpi_name} aria-invalid={!!errors.kpi_name} onChange={(e) => setDraft({ ...draft, kpi_name: e.target.value })} />
              <FieldError>{errors.kpi_name}</FieldError>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="kpi-desc">Description</Label>
              <Input id="kpi-desc" value={draft.description} onChange={(e) => setDraft({ ...draft, description: e.target.value })} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="kpi-target">Monthly target</Label>
                <Input id="kpi-target" inputMode="decimal" value={draft.target} aria-invalid={!!errors.target} onChange={(e) => setDraft({ ...draft, target: e.target.value })} />
                <FieldError>{errors.target}</FieldError>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="kpi-order">Display order</Label>
                <Input id="kpi-order" inputMode="numeric" value={draft.sort_order} aria-invalid={!!errors.sort_order} onChange={(e) => setDraft({ ...draft, sort_order: e.target.value })} />
                <FieldError>{errors.sort_order}</FieldError>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="kpi-status">Status</Label>
              <Select id="kpi-status" className="w-full" value={draft.active_status} onChange={(e) => setDraft({ ...draft, active_status: e.target.value as Kpi['active_status'] })}>
                <option value="ACTIVE">Active</option>
                <option value="INACTIVE">Inactive (hidden from new reports, kept in history)</option>
              </Select>
            </div>
            {formError && <Alert tone="error">{formError}</Alert>}
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setDraft(null)}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? 'Saving…' : 'Save KPI'}
              </Button>
            </div>
          </form>
        )}
      </Dialog>
    </>
  )
}
