import { useAuth } from '@/auth/AuthProvider'
import type { MonthRef } from '@core/types'

/** The current reporting month from the session (falls back to today). */
export function useCurrentMonth(): MonthRef {
  const { session } = useAuth()
  const now = new Date()
  return session ? { month: session.period.current_reporting_month, year: session.period.current_reporting_year } : { month: now.getMonth() + 1, year: now.getFullYear() }
}
