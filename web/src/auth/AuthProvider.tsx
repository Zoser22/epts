import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { api, ApiError, SIGNED_OUT_EVENT, tokenStore } from '@/api/client'
import type { ApiActions, SessionInfo } from '@core/types'

interface AuthState {
  session: SessionInfo | null
  ready: boolean
  login: (req: ApiActions['login']['req']) => Promise<SessionInfo>
  logout: () => Promise<void>
  refresh: () => Promise<void>
}

const AuthContext = createContext<AuthState | null>(null)

// The session summary is kept for the tab so a reload shows the page at once; the server still checks the token on every request.
const SESSION_KEY = 'epts.session'
const readSaved = (): SessionInfo | null => {
  try {
    const raw = tokenStore.get() ? sessionStorage.getItem(SESSION_KEY) : null
    return raw ? (JSON.parse(raw) as SessionInfo) : null
  } catch {
    return null
  }
}
const saveSession = (s: SessionInfo | null) => {
  try {
    if (s) sessionStorage.setItem(SESSION_KEY, JSON.stringify(s))
    else sessionStorage.removeItem(SESSION_KEY)
  } catch {
    /* optional */
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const saved = useState(readSaved)[0]
  const [session, setSessionState] = useState<SessionInfo | null>(saved)
  const [ready, setReady] = useState(saved !== null)
  const setSession = useCallback((s: SessionInfo | null) => {
    saveSession(s)
    setSessionState(s)
  }, [])

  const refresh = useCallback(async () => {
    if (!tokenStore.get()) {
      setSession(null)
      return
    }
    try {
      setSession(await api('getSession'))
    } catch (e) {
      // A dropped connection must not sign anyone out; only the server saying "not signed in" does.
      if (!(e instanceof ApiError) || e.code === 'UNAUTHENTICATED') setSession(null)
    }
  }, [setSession])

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
