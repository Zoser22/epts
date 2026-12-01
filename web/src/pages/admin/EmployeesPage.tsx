import { useMemo, useState, type FormEvent } from 'react'
import { KeyRound, Pencil, Search, UserPlus } from 'lucide-react'
import type { Employee } from '@core/types'
import { api, ApiError } from '@/api/client'
import { CodeReveal } from '@/components/CodeReveal'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Dialog } from '@/components/ui/dialog'
import { FieldError, Input, Label, Select } from '@/components/ui/input'
import { Alert, PageHeader, Skeleton } from '@/components/ui/misc'
import { Table, TBody, TD, TH, THead, TR } from '@/components/ui/table'
import { useApi } from '@/hooks/useApi'

type Draft = Employee & { isNew: boolean }

export function EmployeesPage() {
  const { data, error, loading, reload } = useApi('listEmployees', {})
  const [query, setQuery] = useState('')
  const [draft, setDraft] = useState<Draft | null>(null)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [issued, setIssued] = useState<{ code: string; name: string } | null>(null)
  const [confirmReset, setConfirmReset] = useState<Employee | null>(null)

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase()
    return (data ?? []).filter((e) => !q || `${e.employee_name} ${e.employee_id} ${e.department}`.toLowerCase().includes(q))
  }, [data, query])

  const save = async (e: FormEvent) => {
    e.preventDefault()
    if (!draft) return
    const errs: Record<string, string> = {}
    if (!/^[A-Za-z0-9][A-Za-z0-9_-]{1,19}$/.test(draft.employee_id.trim())) errs.employee_id = 'Letters, digits, - and _ (2 to 20)'
    if (!draft.employee_name.trim()) errs.employee_name = 'Required'
    setErrors(errs)
    if (Object.keys(errs).length) return
    setSaving(true)
    setFormError(null)
    try {
      const { isNew, ...employee } = draft
      const res = await api('saveEmployee', { isNew, employee: { ...employee, employee_id: employee.employee_id.trim() } })
      setDraft(null)
      if (res.access_code) setIssued({ code: res.access_code, name: res.employee.employee_name })
      reload()
    } catch (err) {
      setFormError(err instanceof ApiError ? err.message : 'Could not save')
      if (err instanceof ApiError && err.fields) setErrors(err.fields)
    } finally {
      setSaving(false)
    }
  }

  const reset = async () => {
    if (!confirmReset) return
    setSaving(true)
    try {
      const r = await api('resetAccessCode', { employeeId: confirmReset.employee_id })
      setIssued({ code: r.access_code, name: confirmReset.employee_name })
      setConfirmReset(null)
    } catch (err) {
      setFormError(err instanceof ApiError ? err.message : 'Could not reset')
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      <PageHeader
        title="Employees"
        description="Add employees and issue their private access codes. Deactivated employees can't sign in; their history is kept."
        actions={
          <Button
            onClick={() => {
              setErrors({})
              setFormError(null)
              setDraft({ isNew: true, employee_id: '', employee_name: '', department: '', active_status: 'ACTIVE' })
            }}
          >
            <UserPlus aria-hidden /> Add employee
          </Button>
        }
      />
      {error && <Alert tone="error">{error.message}</Alert>}
      <div className="relative mb-4 w-full sm:w-72">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" aria-hidden />
        <Input placeholder="Search employees" aria-label="Search employees" className="pl-9" value={query} onChange={(e) => setQuery(e.target.value)} />
      </div>
      {loading && !data ? (
        <Skeleton className="h-64" />
      ) : (
        <Card>
          <Table>
            <THead>
              <tr>
                <TH>Employee</TH>
                <TH>Employee ID</TH>
                <TH>Department</TH>
                <TH>Status</TH>
                <TH>
                  <span className="sr-only">Actions</span>
                </TH>
              </tr>
            </THead>
            <TBody>
              {rows.map((e) => (
                <TR key={e.employee_id}>
                  <TD className="font-medium text-slate-900">{e.employee_name}</TD>
                  <TD className="tabular">{e.employee_id}</TD>
                  <TD>{e.department || '—'}</TD>
                  <TD>
                    <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${e.active_status === 'ACTIVE' ? 'bg-green-50 text-green-700' : 'bg-slate-100 text-slate-600'}`}>{e.active_status === 'ACTIVE' ? 'Active' : 'Inactive'}</span>
                  </TD>
                  <TD className="whitespace-nowrap text-right">
                    <Button variant="ghost" size="sm" onClick={() => setConfirmReset(e)}>
                      <KeyRound aria-hidden /> Reset access code
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setErrors({})
                        setFormError(null)
                        setDraft({ ...e, isNew: false })
                      }}
                    >
                      <Pencil aria-hidden /> Edit
                    </Button>
                  </TD>
                </TR>
              ))}
            </TBody>
          </Table>
        </Card>
      )}

      <Dialog open={!!draft} onOpenChange={(o) => !o && setDraft(null)} title={draft?.isNew ? 'Add employee' : 'Edit employee'} description={draft?.isNew ? 'An access code is generated when you save.' : undefined}>
        {draft && (
          <form onSubmit={save} className="space-y-4" noValidate>
            <div className="space-y-1.5">
              <Label htmlFor="emp-id">Employee ID</Label>
              <Input id="emp-id" value={draft.employee_id} disabled={!draft.isNew} placeholder="EMP-007" aria-invalid={!!errors.employee_id} onChange={(e) => setDraft({ ...draft, employee_id: e.target.value.toUpperCase() })} />
              <FieldError>{errors.employee_id}</FieldError>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="emp-name">Full name</Label>
              <Input id="emp-name" value={draft.employee_name} aria-invalid={!!errors.employee_name} onChange={(e) => setDraft({ ...draft, employee_name: e.target.value })} />
              <FieldError>{errors.employee_name}</FieldError>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="emp-dept">Department</Label>
              <Input id="emp-dept" value={draft.department} onChange={(e) => setDraft({ ...draft, department: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="emp-status">Status</Label>
              <Select id="emp-status" className="w-full" value={draft.active_status} onChange={(e) => setDraft({ ...draft, active_status: e.target.value as Employee['active_status'] })}>
                <option value="ACTIVE">Active</option>
                <option value="INACTIVE">Inactive (cannot sign in)</option>
              </Select>
            </div>
            {formError && <Alert tone="error">{formError}</Alert>}
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setDraft(null)}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? 'Saving…' : draft.isNew ? 'Add and issue code' : 'Save'}
              </Button>
            </div>
          </form>
        )}
      </Dialog>

      <Dialog open={!!confirmReset} onOpenChange={(o) => !o && setConfirmReset(null)} title="Reset access code?" description={`${confirmReset?.employee_name}'s current code will stop working immediately.`}>
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={() => setConfirmReset(null)}>
            Cancel
          </Button>
          <Button onClick={reset} disabled={saving}>
            {saving ? 'Resetting…' : 'Issue new code'}
          </Button>
        </div>
      </Dialog>

      <CodeReveal code={issued?.code ?? null} name={issued?.name ?? ''} onClose={() => setIssued(null)} />
    </>
  )
}
