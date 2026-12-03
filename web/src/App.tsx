import { BarChart3, FileText, GitCompareArrows, History, LayoutDashboard, ScrollText, Send, Settings, Target, Users, UsersRound, CalendarCog } from 'lucide-react'
import { lazy } from 'react'
import { createBrowserRouter, createHashRouter, Navigate, RouterProvider } from 'react-router'
import { IS_DEMO } from '@/api/client'
import { AuthProvider, useAuth } from '@/auth/AuthProvider'
import { homeFor, RequireRole } from '@/auth/RequireRole'
import { AppShell, type NavItem } from '@/components/layout/AppShell'
import { FullPageLoader } from '@/components/layout/FullPageLoader'
import { LoginPage } from '@/pages/LoginPage'

// Each role's screens load on demand, so people never download screens they cannot use.
const lazyPage = <T extends Record<string, React.ComponentType>>(load: () => Promise<T>, name: keyof T & string) => lazy(() => load().then((m) => ({ default: m[name] })))
const DashboardPage = lazyPage(() => import('@/pages/employee/DashboardPage'), 'DashboardPage')
const SubmitPage = lazyPage(() => import('@/pages/employee/SubmitPage'), 'SubmitPage')
const HistoryPage = lazyPage(() => import('@/pages/employee/HistoryPage'), 'HistoryPage')
const TeamPage = lazyPage(() => import('@/pages/team/TeamPage'), 'TeamPage')
const PersonPage = lazyPage(() => import('@/pages/team/PersonPage'), 'PersonPage')
const ComparePage = lazyPage(() => import('@/pages/team/ComparePage'), 'ComparePage')
const ReportsPage = lazyPage(() => import('@/pages/team/ReportsPage'), 'ReportsPage')
const OverviewPage = lazyPage(() => import('@/pages/manager/OverviewPage'), 'OverviewPage')
const PeoplePage = lazyPage(() => import('@/pages/manager/PeoplePage'), 'PeoplePage')
const TeamsPage = lazyPage(() => import('@/pages/manager/TeamsPage'), 'TeamsPage')
const QuestionsPage = lazyPage(() => import('@/pages/manager/QuestionsPage'), 'QuestionsPage')
const PeriodsPage = lazyPage(() => import('@/pages/manager/PeriodsPage'), 'PeriodsPage')
const AuditPage = lazyPage(() => import('@/pages/manager/AuditPage'), 'AuditPage')
const SettingsPage = lazyPage(() => import('@/pages/manager/SettingsPage'), 'SettingsPage')

const employeeNav: NavItem[] = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/submit', label: 'Questions', icon: Send },
  { to: '/history', label: 'History', icon: History },
]
const dmNav: NavItem[] = [
  { to: '/team', label: 'My Team', icon: UsersRound, end: true },
  { to: '/team/compare', label: 'Compare', icon: GitCompareArrows },
  { to: '/team/reports', label: 'Reports', icon: FileText },
]
const managerNav: NavItem[] = [
  { to: '/manager', label: 'Overview', icon: BarChart3, end: true },
  { to: '/manager/people', label: 'People', icon: Users },
  { to: '/manager/teams', label: 'Teams', icon: UsersRound },
  { to: '/manager/compare', label: 'Compare', icon: GitCompareArrows },
  { to: '/manager/reports', label: 'Reports', icon: FileText },
  { to: '/manager/questions', label: 'Questions', icon: Target },
  { to: '/manager/periods', label: 'Periods', icon: CalendarCog },
  { to: '/manager/settings', label: 'Settings', icon: Settings },
  { to: '/manager/audit', label: 'Audit', icon: ScrollText },
]

function Home() {
  const { session, ready } = useAuth()
  if (!ready) return <FullPageLoader />
  return <Navigate to={session ? homeFor(session.role) : '/login'} replace />
}

// The demo is a single file, so it routes with the URL hash.
const router = (IS_DEMO ? createHashRouter : createBrowserRouter)([
  { path: '/login', element: <LoginPage /> },
  { path: '/', element: <Home /> },
  {
    element: <RequireRole roles={['employee']} />,
    children: [{ element: <AppShell nav={employeeNav} />, children: [
      { path: '/dashboard', element: <DashboardPage /> },
      { path: '/submit', element: <SubmitPage /> },
      { path: '/history', element: <HistoryPage /> },
    ] }],
  },
  {
    element: <RequireRole roles={['dm']} />,
    children: [{ element: <AppShell nav={dmNav} />, children: [
      { path: '/team', element: <TeamPage /> },
      { path: '/team/person/:id', element: <PersonPage /> },
      { path: '/team/compare', element: <ComparePage /> },
      { path: '/team/reports', element: <ReportsPage /> },
    ] }],
  },
  {
    element: <RequireRole roles={['manager']} />,
    children: [{ element: <AppShell nav={managerNav} />, children: [
      { path: '/manager', element: <OverviewPage /> },
      { path: '/manager/team/:teamId', element: <TeamPage /> },
      { path: '/manager/person/:id', element: <PersonPage /> },
      { path: '/manager/people', element: <PeoplePage /> },
      { path: '/manager/teams', element: <TeamsPage /> },
      { path: '/manager/compare', element: <ComparePage /> },
      { path: '/manager/reports', element: <ReportsPage /> },
      { path: '/manager/questions', element: <QuestionsPage /> },
      { path: '/manager/periods', element: <PeriodsPage /> },
      { path: '/manager/settings', element: <SettingsPage /> },
      { path: '/manager/audit', element: <AuditPage /> },
    ] }],
  },
  { path: '*', element: <Home /> },
])

export default function App() {
  return (
    <AuthProvider>
      <RouterProvider router={router} />
    </AuthProvider>
  )
}
