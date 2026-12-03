import mark from '@/assets/zoser-mark.webp'
import { BRAND } from '@/config/branding'

export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <img src={mark} alt="" className="h-8 w-auto shrink-0" width={43} height={32} />
      {!compact && (
        <div className="leading-tight">
          <div className="text-sm font-bold tracking-tight text-ink">
            ZOSER <span className="text-brand-600">Pharma</span>
          </div>
          <div className="text-[11px] text-ink-muted">{BRAND.productName}</div>
        </div>
      )}
    </div>
  )
}
