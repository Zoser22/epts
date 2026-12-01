import type { KpiResult } from '@core/types'
import { ArrowDownRight, ArrowUpRight } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { num, pct } from '@/lib/format'
import { cn } from '@/lib/utils'
import { ProgressBar } from './ProgressBar'
import { StatusBadge } from './StatusBadge'

export function KpiCard({ kpi, previous }: { kpi: KpiResult; previous?: KpiResult | null }) {
  const delta = previous && previous.achievement !== null && kpi.achievement !== null ? kpi.achievement - previous.achievement : null
  return (
    <Card className="p-5" data-testid={`kpi-card-${kpi.kpi_id}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="truncate text-sm font-semibold text-slate-900">{kpi.kpi_name}</h3>
          <p className="mt-0.5 text-xs text-slate-500 tabular">
            Target <span className="font-medium text-slate-700">{num(kpi.target)}</span>
          </p>
        </div>
        <div className="text-right">
          <div className="text-xl font-semibold tracking-tight text-slate-900 tabular" data-testid="kpi-achievement">
            {pct(kpi.achievement)}
          </div>
          {delta !== null && (
            <div className={cn('mt-0.5 inline-flex items-center gap-0.5 text-xs font-medium tabular', delta >= 0 ? 'text-green-700' : 'text-red-700')}>
              {delta >= 0 ? <ArrowUpRight className="size-3" aria-hidden /> : <ArrowDownRight className="size-3" aria-hidden />}
              {delta >= 0 ? '+' : ''}
              {delta.toFixed(1)} pts vs last month
            </div>
          )}
        </div>
      </div>
      <ProgressBar className="mt-4" value={kpi.achievement} status={kpi.status} label={`${kpi.kpi_name} achievement`} />
      <div className="mt-3 flex items-center justify-between gap-2">
        <p className="min-w-0 truncate text-xs text-slate-500 tabular">
          Actual <span className="font-medium text-slate-800" data-testid="kpi-actual">{num(kpi.actual)}</span> of {num(kpi.target)}
        </p>
        <StatusBadge status={kpi.status} />
      </div>
    </Card>
  )
}
