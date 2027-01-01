import { lazy, Suspense } from 'react'
import { createBrowserRouter, Outlet, RouterProvider, ScrollRestoration } from 'react-router-dom'
import StatusPage from './components/common/StatusPage'
import { Loading } from './components/ui/Controls'
const Landing = lazy(() => import('./features/landing/Landing'))
const Auth = lazy(() => import('./features/auth/Auth'))
const Shell = lazy(() => import('./layouts/Shell'))
const Overview = lazy(() => import('./features/dashboard/Overview'))
const Plan = lazy(() => import('./features/monitoring/Plan'))
const Live = lazy(() => import('./features/monitoring/Live'))
const Zones = lazy(() => import('./features/zones/Zones'))
const Incidents = lazy(() => import('./features/incidents/Incidents'))
const Evidence = lazy(() => import('./features/media/Evidence'))
const Analytics = lazy(() => import('./features/analytics/Analytics'))
const Admin = lazy(() => import('./features/users/Admin'))
const Settings = lazy(() => import('./features/settings/Settings'))
const router = createBrowserRouter([
  {
    path: '/',
    errorElement: <StatusPage failure />,
    element: (
      <>
        <a href="#main" className="skip">
          Skip to content
        </a>
        <Suspense fallback={<Loading />}>
          <Outlet />
        </Suspense>
        <ScrollRestoration />
      </>
    ),
    children: [
      { index: true, element: <Landing /> },
      ...['login', 'forgot-password', 'reset-password'].map((path) => ({ path, element: <Auth /> })),
      {
        path: 'dashboard',
        element: <Shell />,
        children: [
          { index: true, element: <Overview /> },
          { path: 'command', element: <Live command /> },
          { path: 'plan', element: <Plan /> },
          { path: 'live', element: <Live /> },
          { path: 'zones', element: <Zones /> },
          { path: 'incidents', element: <Incidents /> },
          { path: 'evidence', element: <Evidence /> },
          { path: 'analytics', element: <Analytics /> },
          { path: 'reports', element: <Analytics reports /> },
          { path: 'settings', element: <Settings /> },
          ...['users', 'cameras', 'audit-logs', 'system-health'].map((path) => ({
            path,
            element: <Admin page={path} />,
          })),
        ],
      },
      { path: '*', element: <StatusPage /> },
    ],
  },
])
export default function App() {
  return <RouterProvider router={router} />
}
