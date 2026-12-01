import type { PerformanceStatus } from '@core/types'
import { STATUS } from '@/lib/format'
import { cn } from '@/lib/utils'

/** The bar fills to 100% at most; the label beside it shows the real, uncapped figure. */
export function ProgressBar({ value, status, label, className }: { value: number | null; status: PerformanceStatus; label: string; className?: string }) {
  const width = Math.max(0, Math.min(100, value ?? 0))
  return (
    <div
      className={cn('h-2 w-full overflow-hidden rounded-full bg-slate-100', className)}
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(width)}
      aria-valuetext={value === null ? 'No data' : `${value.toFixed(1)}%`}
    >
      <div className={cn('h-full rounded-full transition-[width] duration-700 ease-out', STATUS[status].bar)} style={{ width: `${width}%` }} />
    </div>
  )
}
