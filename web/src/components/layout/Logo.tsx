export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <svg viewBox="0 0 32 32" className="size-8 shrink-0" aria-hidden>
        <rect width="32" height="32" rx="8" fill="#1E3A5F" />
        <path d="M8 22l5-6 4 3 7-9" fill="none" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      {!compact && (
        <div className="leading-tight">
          <div className="text-sm font-semibold text-slate-900">EPTS</div>
          <div className="text-[11px] text-slate-500">Performance Tracking</div>
        </div>
      )}
    </div>
  )
}
