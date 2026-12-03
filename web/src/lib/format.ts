import type { PerformanceStatus, SubmissionState } from '@core/types'

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

/** "2026-11" -> "November 2026" */
export const periodLabel = (id: string) => {
  const [y, m] = id.split('-').map(Number)
  return `${MONTHS[m - 1] ?? ''} ${y}`
}
export const periodShort = (id: string) => {
  const [y, m] = id.split('-').map(Number)
  return `${(MONTHS[m - 1] ?? '').slice(0, 3)} ${String(y).slice(2)}`
}

export const pct = (n: number | null | undefined, digits = 1) => (n === null || n === undefined ? '—' : `${n.toFixed(digits)}%`)
export const num = (n: number | null | undefined) => (n === null || n === undefined ? '—' : n.toLocaleString('en-US'))
export const dateTime = (iso: string | null | undefined) =>
  iso ? new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—'

export const STATUS: Record<PerformanceStatus, { label: string; text: string; badge: string; bar: string; hex: string }> = {
  ACHIEVED: { label: 'Achieved', text: 'text-green-700', badge: 'bg-green-50 text-green-700 ring-green-600/20', bar: 'bg-success', hex: '#16a34a' },
  ON_TRACK: { label: 'On track', text: 'text-amber-700', badge: 'bg-amber-50 text-amber-700 ring-amber-600/20', bar: 'bg-warning', hex: '#d97706' },
  BELOW_TARGET: { label: 'Below target', text: 'text-red-700', badge: 'bg-red-50 text-red-700 ring-red-600/20', bar: 'bg-danger', hex: '#dc2626' },
  NOT_SUBMITTED: { label: 'Not submitted', text: 'text-slate-500', badge: 'bg-slate-100 text-slate-600 ring-slate-500/20', bar: 'bg-slate-300', hex: '#94a3b8' },
}

export const STATE: Record<SubmissionState, { label: string; badge: string }> = {
  SUBMITTED: { label: 'Submitted', badge: 'bg-green-50 text-green-700 ring-green-600/20' },
  IN_PROGRESS: { label: 'In progress', badge: 'bg-amber-50 text-amber-700 ring-amber-600/20' },
  PENDING: { label: 'Not started', badge: 'bg-slate-100 text-slate-600 ring-slate-500/20' },
}

/** Colour for a percentage when no explicit status exists (thresholds come from settings). */
export const statusFor = (v: number | null, achieved = 100, onTrack = 80): PerformanceStatus =>
  v === null ? 'NOT_SUBMITTED' : v >= achieved ? 'ACHIEVED' : v >= onTrack ? 'ON_TRACK' : 'BELOW_TARGET'
