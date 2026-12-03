import { useEffect, useState } from 'react'
import { api, ApiError } from '@/api/client'
import type { AppSettings } from '@core/types'
import { useAuth } from '@/auth/AuthProvider'
import { useApi } from '@/hooks/useApi'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input, Label, Select } from '@/components/ui/input'
import { Alert, ErrorBox, PageHeader, Skeleton } from '@/components/ui/misc'

export function SettingsPage() {
  const { refresh } = useAuth()
  const { data, error, reload } = useApi('getSettings', {})
  const [f, setF] = useState<Record<string, string>>({})
  const [msg, setMsg] = useState<{ tone: 'success' | 'error'; text: string } | null>(null)
  useEffect(() => { if (data) setF({ overall_cap: String(data.overall_cap), achieved_at: String(data.achieved_at), on_track_at: String(data.on_track_at), show_rank_to_employee: data.show_rank_to_employee ? 'YES' : 'NO', first_period: data.first_period }) }, [data])
  if (error) return <ErrorBox error={error} onRetry={reload} />
  if (!data) return <Skeleton className="h-64" />
  const save = async () => {
    const settings: Partial<AppSettings> = { overall_cap: Number(f.overall_cap), achieved_at: Number(f.achieved_at), on_track_at: Number(f.on_track_at), show_rank_to_employee: f.show_rank_to_employee === 'YES', first_period: f.first_period }
    try { await api('saveSettings', { settings }); await refresh(); setMsg({ tone: 'success', text: 'Saved' }) } catch (e) { setMsg({ tone: 'error', text: e instanceof ApiError ? e.message : 'Something went wrong' }) }
  }
  const field = (k: string, label: string, hint: string) => (
    <div><Label htmlFor={`s-${k}`}>{label}</Label><Input id={`s-${k}`} value={f[k] ?? ''} onChange={(e) => setF({ ...f, [k]: e.target.value })} /><p className="mt-0.5 text-xs text-slate-500">{hint}</p></div>
  )
  return (
    <>
      <PageHeader title="Settings" />
      <Card className="max-w-xl"><CardContent className="space-y-4 pt-5">
        {field('overall_cap', 'Cap inside the overall average (%)', 'A question above this counts as this value in the overall score. Its real % stays visible.')}
        {field('achieved_at', 'Achieved from (%)', 'Overall at or above this is Achieved.')}
        {field('on_track_at', 'On track from (%)', 'Overall at or above this is On track; below it is Below target.')}
        {field('first_period', 'First month (YYYY-MM)', 'Earliest month that can be evaluated.')}
        <div><Label htmlFor="s-rank">Employees see their rank in the team</Label><Select id="s-rank" className="w-full" value={f.show_rank_to_employee ?? 'YES'} onChange={(e) => setF({ ...f, show_rank_to_employee: e.target.value })}><option value="YES">Yes</option><option value="NO">No</option></Select></div>
        {msg && <Alert tone={msg.tone}>{msg.text}</Alert>}
        <Button onClick={save} data-testid="save-settings">Save settings</Button>
      </CardContent></Card>
    </>
  )
}
