import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { Card } from '@/components/ui/card'

export function StatCard({ label, value, icon: Icon, hint, testId }: { label: string; value: ReactNode; icon: LucideIcon; hint?: ReactNode; testId?: string }) {
  return (
    <Card className="p-5" data-testid={testId}>
      <div className="flex items-center justify-between">
        <p className="text-sm text-slate-500">{label}</p>
        <span className="grid size-8 place-items-center rounded-lg bg-navy-50 text-navy-700">
          <Icon className="size-4" aria-hidden />
        </span>
      </div>
      <p className="mt-3 text-3xl font-semibold tracking-tight text-slate-900 tabular" data-testid={testId ? `${testId}-value` : undefined}>
        {value}
      </p>
      {hint && <div className="mt-1 text-xs text-slate-500">{hint}</div>}
    </Card>
  )
}
