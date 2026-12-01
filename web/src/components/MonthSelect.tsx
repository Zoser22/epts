import type { MonthRef } from '@core/types'
import { CalendarDays } from 'lucide-react'
import { Select } from '@/components/ui/input'
import { monthLabel, monthValue, parseMonthValue, recentMonths } from '@/lib/format'

export function MonthSelect({ value, onChange, end, count = 24, testId }: { value: MonthRef; onChange: (m: MonthRef) => void; end: MonthRef; count?: number; testId?: string }) {
  return (
    <label className="flex items-center gap-2 text-sm text-slate-600">
      <CalendarDays className="size-4" aria-hidden />
      <span className="sr-only">Month</span>
      <Select aria-label="Month" data-testid={testId} value={monthValue(value)} onChange={(e) => onChange(parseMonthValue(e.target.value))}>
        {recentMonths(end, count).map((m) => (
          <option key={monthValue(m)} value={monthValue(m)}>
            {monthLabel(m)}
          </option>
        ))}
      </Select>
    </label>
  )
}
