import { Navigate, Outlet, useLocation } from 'react-router'
import type { Role } from '@core/types'
import { useAuth } from './AuthProvider'
import { FullPageLoader } from '@/components/layout/FullPageLoader'

export const homeFor = (role: Role) => (role === 'manager' ? '/manager' : role === 'dm' ? '/team' : '/dashboard')

/**
 * Route guard for the UI only. Real protection is on the server: every action checks the
 * session, role and data scope, so hiding a route here is a convenience, not a security control.
 */
export function RequireRole({ roles }: { roles: Role[] }) {
  const { session, ready } = useAuth()
  const location = useLocation()
  if (!ready) return <FullPageLoader />
  if (!session) return <Navigate to="/login" replace state={{ from: location.pathname }} />
  if (!roles.includes(session.role)) return <Navigate to={homeFor(session.role)} replace />
  return <Outlet />
}
