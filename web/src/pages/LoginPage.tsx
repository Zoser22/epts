import { useState, type FormEvent } from 'react'
import { Navigate, useNavigate } from 'react-router'
import { ShieldCheck, UserRound } from 'lucide-react'
import { ApiError, IS_DEMO } from '@/api/client'
import { useAuth } from '@/auth/AuthProvider'
import { homeFor } from '@/auth/RequireRole'
import logo from '@/assets/zoser-logo.webp'
import { BrandBackground } from '@/components/brand/BrandBackground'
import { BRAND } from '@/config/branding'
import { Button } from '@/components/ui/button'
import { Input, Label } from '@/components/ui/input'
import { Alert } from '@/components/ui/misc'
import { cn } from '@/lib/utils'

export function LoginPage() {
  const { session, login } = useAuth()
  const navigate = useNavigate()
  const [mode, setMode] = useState<'employee' | 'admin'>('employee')
  const [id, setId] = useState('')
  const [secret, setSecret] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  if (session) return <Navigate to={homeFor(session.role)} replace />

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    if (!id.trim() || !secret) {
      setError(mode === 'employee' ? 'Enter your Employee ID and access code' : 'Enter the admin username and password')
      return
    }
    setBusy(true)
    try {
      const info = await login(mode === 'employee' ? { kind: 'employee', employeeId: id, accessCode: secret } : { kind: 'admin', username: id, password: secret })
      navigate(homeFor(info.role), { replace: true })
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Sign-in failed. Please try again')
    } finally {
      setBusy(false)
    }
  }

  const switchMode = (m: 'employee' | 'admin') => {
    setMode(m)
    setId('')
    setSecret('')
    setError(null)
  }

  return (
    <div className="grid min-h-screen place-items-center px-4 py-10 sm:py-16">
      <BrandBackground />
      <div className="w-full max-w-sm sm:max-w-md">
        <div className="mb-6 flex justify-center sm:mb-8">
          <img src={logo} alt={BRAND.company} className="h-auto w-52 sm:w-64" width={520} height={359} />
        </div>
        <div className="rounded-3xl border border-slate-200/70 bg-white/90 p-6 shadow-[0_20px_50px_-20px_rgb(220_87_30/0.25)] backdrop-blur sm:p-8">
          <div className="mb-1 h-1 w-12 rounded-full bg-gradient-to-r from-brand-500 to-amber-brand" aria-hidden />
          <h1 className="mt-4 text-2xl font-bold tracking-tight text-ink">{BRAND.loginWelcome}</h1>
          <p className="mt-1 text-sm font-medium text-brand-700">{BRAND.siteTitle}</p>
          <p className="mt-3 text-sm text-slate-500">{mode === 'employee' ? 'Use the Employee ID and access code from your manager.' : 'Administrator access.'}</p>

          <div className="mt-6 grid grid-cols-2 rounded-xl bg-brand-50 p-1 text-sm" role="tablist" aria-label="Account type">
            {(['employee', 'admin'] as const).map((m) => (
              <button
                key={m}
                type="button"
                role="tab"
                aria-selected={mode === m}
                onClick={() => switchMode(m)}
                className={cn('flex items-center justify-center gap-1.5 rounded-lg py-2 font-medium transition-colors', mode === m ? 'bg-white text-brand-700 shadow-sm' : 'text-slate-500 hover:text-slate-700')}
              >
                {m === 'employee' ? <UserRound className="size-4" aria-hidden /> : <ShieldCheck className="size-4" aria-hidden />}
                {m === 'employee' ? 'Employee' : 'Admin'}
              </button>
            ))}
          </div>

          <form onSubmit={submit} className="mt-6 space-y-4" noValidate>
            <div className="space-y-1.5">
              <Label htmlFor="login-id">{mode === 'employee' ? 'Employee ID' : 'Username'}</Label>
              <Input id="login-id" autoComplete="username" autoCapitalize={mode === 'employee' ? 'characters' : 'none'} placeholder={mode === 'employee' ? 'EMP-001' : 'admin'} value={id} onChange={(e) => setId(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="login-secret">{mode === 'employee' ? 'Access code' : 'Password'}</Label>
              <Input id="login-secret" type="password" autoComplete="current-password" placeholder={mode === 'employee' ? 'XXXX-XXXX' : ''} value={secret} onChange={(e) => setSecret(e.target.value)} />
            </div>
            {error && <Alert tone="error">{error}</Alert>}
            <Button type="submit" className="w-full" size="lg" disabled={busy}>
              {busy ? 'Signing in…' : 'Sign in'}
            </Button>
          </form>
        </div>
        {IS_DEMO && (
          <div className="mt-4 rounded-xl border border-brand-100 bg-brand-50 p-4 text-sm text-brand-800" data-testid="demo-accounts">
            <p className="font-semibold">Demo mode: sample data, example KPIs</p>
            <p className="mt-1 text-xs text-brand-700">Nothing is saved; reloading the page resets everything. Click an account to fill it in.</p>
            <div className="mt-3 grid gap-2">
              {[
                { label: 'Admin', sub: 'admin', mode: 'admin' as const, id: 'admin', secret: 'EptsDemo!2026' },
                { label: 'Employee · Sara Ali', sub: 'EMP-001 · not yet submitted', mode: 'employee' as const, id: 'EMP-001', secret: 'K7MQ-4TRX' },
                { label: 'Employee · Omar Hassan', sub: 'EMP-002 · already submitted', mode: 'employee' as const, id: 'EMP-002', secret: 'P3VW-8NHC' },
              ].map((a) => (
                <button
                  key={a.id}
                  type="button"
                  className="flex flex-col items-start gap-0.5 rounded-xl border border-brand-100 bg-white px-3 py-2 text-left hover:border-brand-300 sm:flex-row sm:items-center sm:justify-between"
                  onClick={() => {
                    switchMode(a.mode)
                    setId(a.id)
                    setSecret(a.secret)
                  }}
                >
                  <span className="font-medium text-slate-900">{a.label}</span>
                  <span className="text-xs text-slate-500">{a.sub}</span>
                </button>
              ))}
            </div>
          </div>
        )}
        <p className="mt-6 text-center text-xs text-slate-400">Lost your access code? Ask your administrator to reset it.</p>
      </div>
    </div>
  )
}
