import type { PerformanceStatus } from '@core/types'
import { CheckCircle2, CircleDashed, MinusCircle, TrendingUp } from 'lucide-react'
import { STATUS } from '@/lib/format'
import { cn } from '@/lib/utils'

const ICON = { ACHIEVED: CheckCircle2, ON_TRACK: TrendingUp, BELOW_TARGET: MinusCircle, NOT_SUBMITTED: CircleDashed }

/** Status always carries an icon and a label, never colour alone. */
export function StatusBadge({ status, className }: { status: PerformanceStatus; className?: string }) {
  const Icon = ICON[status]
  return (
    <span className={cn('inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset', STATUS[status].badge, className)}>
      <Icon className="size-3" aria-hidden />
      {STATUS[status].label}
    </span>
  )
}
