import { LogOut, type LucideIcon } from 'lucide-react'
import { Suspense } from 'react'
import { NavLink, Outlet, useNavigate } from 'react-router'
import { IS_DEMO } from '@/api/client'
import { useAuth } from '@/auth/AuthProvider'
import { cn } from '@/lib/utils'
import { BrandBackground } from '@/components/brand/BrandBackground'
import { Logo } from './Logo'

const ROLE_LABEL = { employee: 'Employee', dm: 'District Manager', manager: 'Manager' } as const

export interface NavItem {
  to: string
  label: string
  icon: LucideIcon
  end?: boolean
}

export function AppShell({ nav }: { nav: NavItem[] }) {
  const { session, logout } = useAuth()
  const navigate = useNavigate()
  const signOut = async () => {
    await logout()
    navigate('/login', { replace: true })
  }

  return (
    <div className="min-h-screen md:pl-64">
      <BrandBackground />
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 hidden w-64 flex-col border-r border-slate-200/70 bg-white/85 backdrop-blur md:flex" aria-label="Sidebar">
        <div className="px-5 py-6">
          <Logo />
        </div>
        <nav className="flex-1 space-y-1 px-3" aria-label="Main">
          {nav.map((n) => (
            <NavLink
              key={n.to}
              to={n.to}
              end={n.end}
              className={({ isActive }) =>
                cn(
                  'relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors',
                  isActive
                    ? 'bg-gradient-to-r from-brand-50 to-amber-50 text-brand-700 before:absolute before:inset-y-2 before:left-0 before:w-1 before:rounded-full before:bg-brand-500'
                    : 'text-slate-600 hover:bg-brand-50/60 hover:text-slate-900',
                )
              }
            >
              <n.icon className="size-4" aria-hidden />
              {n.label}
            </NavLink>
          ))}
        </nav>
        <div className="border-t border-slate-200/70 p-3">
          <div className="px-3 pb-2">
            <div className="truncate text-sm font-medium text-slate-900">{session?.name}</div>
            <div className="truncate text-xs text-slate-500">{session ? ROLE_LABEL[session.role] + ' · ' + session.user_id : ''}</div>
          </div>
          <button onClick={signOut} className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900">
            <LogOut className="size-4" aria-hidden />
            Logout
          </button>
        </div>
      </aside>

      {/* Mobile top bar */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-slate-200/70 bg-white/85 px-4 py-3 backdrop-blur md:hidden">
        <Logo />
        <div className="flex items-center gap-3">
          <span className="max-w-[30vw] truncate text-sm font-medium text-slate-700">{session?.name}</span>
          <button onClick={signOut} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100" aria-label="Logout">
            <LogOut className="size-4" />
          </button>
        </div>
      </header>

      {IS_DEMO && (
        <div className="border-b border-amber-200 bg-amber-50 px-4 py-2 text-center text-xs text-amber-800">
          Demo with fictional people and sample data. Changes are not saved and reset when you reload.
        </div>
      )}
      <main className="mx-auto max-w-[1200px] px-4 pb-28 pt-6 sm:px-6 md:pb-12 md:pt-8 lg:px-10">
        <Suspense fallback={<div className="h-64 animate-pulse rounded-xl bg-slate-200/70" aria-label="Loading" />}>
          <Outlet />
        </Suspense>
      </main>

      {/* Mobile bottom navigation */}
      <nav className="fixed inset-x-0 bottom-0 z-30 flex overflow-x-auto border-t border-slate-200/70 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden" aria-label="Mobile">
        {nav.map((n) => (
          <NavLink
            key={n.to}
            to={n.to}
            end={n.end}
            className={({ isActive }) =>
              cn('flex min-w-[4.5rem] flex-1 flex-col items-center gap-1 py-2.5 text-[11px] font-medium', isActive ? 'text-brand-600' : 'text-slate-500')
            }
          >
            <n.icon className="size-5" aria-hidden />
            {n.label}
          </NavLink>
        ))}
      </nav>
    </div>
  )
}
