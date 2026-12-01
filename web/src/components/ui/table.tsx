import type { ComponentProps } from 'react'
import { cn } from '@/lib/utils'

export function Table({ className, ...props }: ComponentProps<'table'>) {
  return (
    <div className="relative w-full overflow-x-auto">
      <table className={cn('w-full min-w-[640px] text-sm', className)} {...props} />
    </div>
  )
}
export const THead = (p: ComponentProps<'thead'>) => <thead {...p} className={cn('border-b border-slate-200 bg-slate-50/60', p.className)} />
export const TBody = (p: ComponentProps<'tbody'>) => <tbody {...p} className={cn('divide-y divide-slate-100', p.className)} />
export const TR = (p: ComponentProps<'tr'>) => <tr {...p} className={cn('hover:bg-slate-50/60', p.className)} />
export const TH = (p: ComponentProps<'th'>) => <th scope="col" {...p} className={cn('px-4 py-3 text-left text-xs font-medium uppercase tracking-wide text-slate-500', p.className)} />
export const TD = (p: ComponentProps<'td'>) => <td {...p} className={cn('px-4 py-3 text-slate-700', p.className)} />
