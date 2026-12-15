import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import AppLayout from './components/layout/AppLayout'
import { AuthProvider } from './context/AuthContext'
import { ProtectedRoute } from './components/auth/ProtectedRoute'

// Public pages (no lazy needed — small)
import SignIn from './pages/SignIn'
import Register from './pages/Register'

// Protected pages (lazy loaded)
const Dashboard       = lazy(() => import('./pages/Dashboard'))
const NetworkTopology = lazy(() => import('./components/3d/NetworkTopology3D'))
const Threats         = lazy(() => import('./pages/Threats'))
const Incidents       = lazy(() => import('./pages/Incidents'))
const SelfHealing     = lazy(() => import('./pages/SelfHealing'))
const Analytics       = lazy(() => import('./pages/Analytics'))
const Devices         = lazy(() => import('./pages/Devices'))
const Activity        = lazy(() => import('./pages/Activity'))
const SettingsPage    = lazy(() => import('./pages/SettingsPage'))
const UserDashboard   = lazy(() => import('./pages/UserDashboard'))
const AdminDashboard  = lazy(() => import('./pages/AdminDashboard'))

function PageLoader() {
  return (
    <div className="flex h-48 items-center justify-center text-[12px] text-mut animate-pulse">
      Loading…
    </div>
  )
}

function S({ children }) {
  return <Suspense fallback={<PageLoader />}>{children}</Suspense>
}

export default function App() {
  return (
    <AuthProvider>
      <Routes>
        {/* Public auth routes — full screen, no sidebar */}
        <Route path="/login"    element={<SignIn />} />
        <Route path="/register" element={<Register />} />

        {/* Protected app shell */}
        <Route
          element={
            <ProtectedRoute>
              <AppLayout />
            </ProtectedRoute>
          }
        >
          <Route index                 element={<S><Dashboard /></S>} />
          <Route path="network"        element={<S><NetworkTopology /></S>} />
          <Route path="threats"        element={<S><Threats /></S>} />
          <Route path="incidents"      element={<S><Incidents /></S>} />
          <Route path="self-healing"   element={<S><SelfHealing /></S>} />
          <Route path="analytics"      element={<S><Analytics /></S>} />
          <Route path="devices"        element={<S><Devices /></S>} />
          <Route path="activity"       element={<S><Activity /></S>} />
          <Route path="settings"       element={<S><SettingsPage /></S>} />
          <Route path="user-dashboard" element={<S><UserDashboard /></S>} />

          {/* Admin-only route */}
          <Route
            path="admin"
            element={
              <ProtectedRoute requireAdmin>
                <S><AdminDashboard /></S>
              </ProtectedRoute>
            }
          />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </AuthProvider>
  )
}
