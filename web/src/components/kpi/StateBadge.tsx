import type { SubmissionState } from '@core/types'
import { STATE } from '@/lib/format'
import { cn } from '@/lib/utils'

export function StateBadge({ state, className }: { state: SubmissionState; className?: string }) {
  return <span className={cn('inline-flex shrink-0 items-center whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset', STATE[state].badge, className)}>{STATE[state].label}</span>
}
