import { Navigate, Outlet, useLocation } from 'react-router'
import type { Role } from '@core/types'
import { useAuth } from './AuthProvider'
import { FullPageLoader } from '@/components/layout/FullPageLoader'

export const homeFor = (role: Role) => (role === 'admin' ? '/admin' : '/dashboard')

/**
 * Route guard for the UI only. Real protection is on the server: every action checks the
 * session and role, so hiding a route here is a convenience, not a security control.
 */
export function RequireRole({ role }: { role: Role }) {
  const { session, ready } = useAuth()
  const location = useLocation()
  if (!ready) return <FullPageLoader />
  if (!session) return <Navigate to="/login" replace state={{ from: location.pathname }} />
  if (session.role !== role) return <Navigate to={homeFor(session.role)} replace />
  return <Outlet />
}
