import { BarChart3, CalendarCog, GitCompareArrows, History, LayoutDashboard, Send, Target, Users } from 'lucide-react'
import { lazy } from 'react'
import { createBrowserRouter, createHashRouter, Navigate, RouterProvider } from 'react-router'
import { IS_DEMO } from '@/api/client'
import { AuthProvider, useAuth } from '@/auth/AuthProvider'
import { homeFor, RequireRole } from '@/auth/RequireRole'
import { AppShell, type NavItem } from '@/components/layout/AppShell'
import { FullPageLoader } from '@/components/layout/FullPageLoader'
import { LoginPage } from '@/pages/LoginPage'

// Each role's screens load on demand, so employees never download the admin screens.
const ComparePage = lazy(() => import('@/pages/admin/ComparePage').then((m) => ({ default: m.ComparePage })))
const EmployeeDetailPage = lazy(() => import('@/pages/admin/EmployeeDetailPage').then((m) => ({ default: m.EmployeeDetailPage })))
const EmployeesPage = lazy(() => import('@/pages/admin/EmployeesPage').then((m) => ({ default: m.EmployeesPage })))
const KpisPage = lazy(() => import('@/pages/admin/KpisPage').then((m) => ({ default: m.KpisPage })))
const OverviewPage = lazy(() => import('@/pages/admin/OverviewPage').then((m) => ({ default: m.OverviewPage })))
const PeriodPage = lazy(() => import('@/pages/admin/PeriodPage').then((m) => ({ default: m.PeriodPage })))
const DashboardPage = lazy(() => import('@/pages/employee/DashboardPage').then((m) => ({ default: m.DashboardPage })))
const HistoryPage = lazy(() => import('@/pages/employee/HistoryPage').then((m) => ({ default: m.HistoryPage })))
const SubmitPage = lazy(() => import('@/pages/employee/SubmitPage').then((m) => ({ default: m.SubmitPage })))

const employeeNav: NavItem[] = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/submit', label: 'Submit', icon: Send },
  { to: '/history', label: 'History', icon: History },
]

const adminNav: NavItem[] = [
  { to: '/admin', label: 'Overview', icon: BarChart3, end: true },
  { to: '/admin/employees', label: 'Employees', icon: Users },
  { to: '/admin/compare', label: 'Compare', icon: GitCompareArrows },
  { to: '/admin/kpis', label: 'KPIs', icon: Target },
  { to: '/admin/period', label: 'Period', icon: CalendarCog },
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
    element: <RequireRole role="employee" />,
    children: [
      {
        element: <AppShell nav={employeeNav} />,
        children: [
          { path: '/dashboard', element: <DashboardPage /> },
          { path: '/submit', element: <SubmitPage /> },
          { path: '/history', element: <HistoryPage /> },
        ],
      },
    ],
  },
  {
    element: <RequireRole role="admin" />,
    children: [
      {
        element: <AppShell nav={adminNav} />,
        children: [
          { path: '/admin', element: <OverviewPage /> },
          { path: '/admin/employees', element: <EmployeesPage /> },
          { path: '/admin/employees/:id', element: <EmployeeDetailPage /> },
          { path: '/admin/compare', element: <ComparePage /> },
          { path: '/admin/kpis', element: <KpisPage /> },
          { path: '/admin/period', element: <PeriodPage /> },
        ],
      },
    ],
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
