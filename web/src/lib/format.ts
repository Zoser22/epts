import type { MonthRef, PerformanceStatus } from '@core/types'

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

export const monthName = (m: number) => MONTHS[m - 1] ?? ''
export const monthLabel = (m: MonthRef) => `${monthName(m.month)} ${m.year}`
export const monthShort = (m: MonthRef) => `${monthName(m.month).slice(0, 3)} ${String(m.year).slice(2)}`
export const monthValue = (m: MonthRef) => `${m.year}-${String(m.month).padStart(2, '0')}`
export const parseMonthValue = (v: string): MonthRef => {
  const [y, m] = v.split('-').map(Number)
  return { year: y, month: m }
}

export const pct = (n: number | null | undefined) => (n === null || n === undefined ? '—' : `${n.toFixed(1)}%`)
export const num = (n: number | null | undefined) => (n === null || n === undefined ? '—' : n.toLocaleString('en-US'))
export const dateTime = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—'

export const STATUS: Record<PerformanceStatus, { label: string; text: string; badge: string; bar: string; hex: string }> = {
  ACHIEVED: { label: 'Achieved', text: 'text-green-700', badge: 'bg-green-50 text-green-700 ring-green-600/20', bar: 'bg-success', hex: '#16a34a' },
  ON_TRACK: { label: 'On track', text: 'text-amber-700', badge: 'bg-amber-50 text-amber-700 ring-amber-600/20', bar: 'bg-warning', hex: '#d97706' },
  BELOW_TARGET: { label: 'Below target', text: 'text-red-700', badge: 'bg-red-50 text-red-700 ring-red-600/20', bar: 'bg-danger', hex: '#dc2626' },
  NOT_SUBMITTED: { label: 'Not submitted', text: 'text-slate-500', badge: 'bg-slate-100 text-slate-600 ring-slate-500/20', bar: 'bg-slate-300', hex: '#94a3b8' },
}

/** Months from `end` going back `count`, newest first. */
export function recentMonths(end: MonthRef, count: number): MonthRef[] {
  const out: MonthRef[] = []
  let { month, year } = end
  for (let i = 0; i < count; i++) {
    out.push({ month, year })
    month -= 1
    if (month === 0) {
      month = 12
      year -= 1
    }
  }
  return out
}
