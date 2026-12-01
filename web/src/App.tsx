import { BarChart3, CalendarCog, GitCompareArrows, History, LayoutDashboard, Send, Target, Users } from 'lucide-react'
import { createBrowserRouter, Navigate, RouterProvider } from 'react-router'
import { AuthProvider, useAuth } from '@/auth/AuthProvider'
import { homeFor, RequireRole } from '@/auth/RequireRole'
import { AppShell, type NavItem } from '@/components/layout/AppShell'
import { FullPageLoader } from '@/components/layout/FullPageLoader'
import { ComparePage } from '@/pages/admin/ComparePage'
import { EmployeeDetailPage } from '@/pages/admin/EmployeeDetailPage'
import { EmployeesPage } from '@/pages/admin/EmployeesPage'
import { KpisPage } from '@/pages/admin/KpisPage'
import { OverviewPage } from '@/pages/admin/OverviewPage'
import { PeriodPage } from '@/pages/admin/PeriodPage'
import { DashboardPage } from '@/pages/employee/DashboardPage'
import { HistoryPage } from '@/pages/employee/HistoryPage'
import { SubmitPage } from '@/pages/employee/SubmitPage'
import { LoginPage } from '@/pages/LoginPage'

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

const router = createBrowserRouter([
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
