import { CalendarDays } from 'lucide-react'
import type { PeriodInfo } from '@core/types'
import { Select } from '@/components/ui/input'

export function PeriodSelect({ periods, value, onChange }: { periods: PeriodInfo[]; value: string; onChange: (id: string) => void }) {
  return (
    <label className="flex items-center gap-2 text-sm text-slate-600 no-print">
      <CalendarDays className="size-4" aria-hidden />
      <span className="sr-only">Month</span>
      <Select aria-label="Month" data-testid="period-select" value={value} onChange={(e) => onChange(e.target.value)}>
        {periods.map((p) => (
          <option key={p.period_id} value={p.period_id}>
            {p.label}
            {p.is_current ? ' (current)' : ''}
          </option>
        ))}
      </Select>
    </label>
  )
}
