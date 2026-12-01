import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { api, SIGNED_OUT_EVENT, tokenStore } from '@/api/client'
import type { ApiActions, SessionInfo } from '@core/types'

interface AuthState {
  session: SessionInfo | null
  ready: boolean
  login: (req: ApiActions['login']['req']) => Promise<SessionInfo>
  logout: () => Promise<void>
  refresh: () => Promise<void>
}

const AuthContext = createContext<AuthState | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<SessionInfo | null>(null)
  const [ready, setReady] = useState(false)

  const refresh = useCallback(async () => {
    if (!tokenStore.get()) {
      setSession(null)
      return
    }
    try {
      setSession(await api('getSession'))
    } catch {
      setSession(null)
    }
  }, [])

  useEffect(() => {
    refresh().finally(() => setReady(true))
    const onOut = () => setSession(null)
    window.addEventListener(SIGNED_OUT_EVENT, onOut)
    return () => window.removeEventListener(SIGNED_OUT_EVENT, onOut)
  }, [refresh])

  const login = useCallback(async (req: ApiActions['login']['req']) => {
    const { token, ...info } = await api('login', req)
    tokenStore.set(token)
    setSession(info)
    return info
  }, [])

  const logout = useCallback(async () => {
    try {
      await api('logout')
    } catch {
      /* the session is cleared locally either way */
    }
    tokenStore.clear()
    setSession(null)
  }, [])

  const value = useMemo(() => ({ session, ready, login, logout, refresh }), [session, ready, login, logout, refresh])
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const c = useContext(AuthContext)
  if (!c) throw new Error('useAuth must be used inside AuthProvider')
  return c
}
