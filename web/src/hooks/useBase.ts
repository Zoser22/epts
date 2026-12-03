import { useAuth } from '@/auth/AuthProvider'

/** URL prefix of the signed-in role's screens. */
export function useBase() {
  const { session } = useAuth()
  return session?.role === 'manager' ? '/manager' : '/team'
}
