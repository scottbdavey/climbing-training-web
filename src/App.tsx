import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { BrowserRouter, Navigate, NavLink, Outlet, Route, Routes } from 'react-router'
import { AuthProvider } from './auth/AuthContext'
import { useAuth, useCurrentUser } from './auth/useAuth'
import { ActualSessionPage } from './pages/ActualSessionPage'
import { ActualSessionsPage } from './pages/ActualSessionsPage'
import { ClientPage } from './pages/ClientPage'
import { ClientsPage } from './pages/ClientsPage'
import { GymPage } from './pages/GymPage'
import { InjuriesPage } from './pages/InjuriesPage'
import { KitPage } from './pages/KitPage'
import { ClimbsPage } from './pages/ClimbsPage'
import { InvitesPage } from './pages/InvitesPage'
import { NotificationsPage } from './pages/NotificationsPage'
import { NotificationBell } from './components/NotificationBell'
import { LogSessionPage } from './pages/LogSessionPage'
import { LoginPage } from './pages/LoginPage'
import { PlanPage } from './pages/PlanPage'
import { PerformanceTestsPage } from './pages/PerformanceTestsPage'
import { PlansPage } from './pages/PlansPage'
import { ProfilePage } from './pages/ProfilePage'
import { SchedulePage } from './pages/SchedulePage'
import { SessionPage } from './pages/SessionPage'

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: false, refetchOnWindowFocus: false } },
})

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <BrowserRouter>
          <SignInGate />
        </BrowserRouter>
      </AuthProvider>
    </QueryClientProvider>
  )
}

function SignInGate() {
  const { state } = useAuth()

  if (window.location.pathname === '/reset-password') {
    return <LoginPage />
  }

  if (state.status === 'loading') {
    return <p className="page">Loading…</p>
  }

  if (state.status === 'signed-out') {
    return <LoginPage />
  }

  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Navigate to={`/athletes/${state.user.id}/schedule`} replace />} />
        <Route path="athletes/:athleteId/schedule" element={<SchedulePage />} />
        <Route path="athletes/:athleteId/plans" element={<PlansPage />} />
        <Route path="plans/:planId" element={<PlanPage />} />
        <Route path="sessions/:sessionId" element={<SessionPage />} />
        <Route path="athletes/:athleteId/log" element={<ActualSessionsPage />} />
        <Route path="athletes/:athleteId/tests" element={<PerformanceTestsPage />} />
        <Route path="actual-sessions/:actualId" element={<ActualSessionPage />} />
        <Route path="log" element={<LogSessionPage />} />
        <Route path="clients" element={<ClientsPage />} />
        <Route path="invites" element={<InvitesPage />} />
        <Route path="climbs" element={<ClimbsPage />} />
        <Route path="profile" element={<ProfilePage />} />
        <Route path="kit" element={<KitPage />} />
        <Route path="injuries" element={<InjuriesPage />} />
        <Route path="gyms/:gymId" element={<GymPage />} />
        <Route path="clients/:athleteId" element={<ClientPage />} />
        <Route path="notifications" element={<NotificationsPage />} />
        <Route path="*" element={<p>Page not found.</p>} />
      </Route>
    </Routes>
  )
}

function Layout() {
  const user = useCurrentUser()
  const { logout } = useAuth()
  return (
    <>
      <header className="topbar">
        <NavLink to="/" className="brand" aria-label="Climb Training home">
          <img src="/brand/climb-training-logo.png" alt="Climb Training — Three Cliffs, climber and crash pad" />
          <span>CLIMB <em>TRAINING</em></span>
        </NavLink>
        <nav aria-label="Main navigation">
          <NavLink to={`/athletes/${user.id}/schedule`}>Schedule</NavLink>
          <NavLink to={`/athletes/${user.id}/plans`}>My plans</NavLink>
          <NavLink to={`/athletes/${user.id}/log`}>Training log</NavLink>
          <NavLink to="/climbs">Climbs</NavLink>
          <NavLink to="/clients">Clients</NavLink>
        </nav>
        <div className="topbar-actions">
          <NotificationBell />
          <NavLink to="/profile" className="profile-link">{user.displayName}</NavLink>
          <button type="button" className="sign-out" onClick={() => void logout()}>
            Sign out
          </button>
        </div>
      </header>
      <main className="page">
        <Outlet />
      </main>
    </>
  )
}
