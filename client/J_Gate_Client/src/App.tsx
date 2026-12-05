import { useEffect } from 'react'
import type { ReactNode } from 'react'
import { AppLayout } from './components/Layout'
import { AuthProvider, useAuth } from './lib/auth'
import { matchPath, navigate, useLocation } from './lib/router'
import { ToastProvider } from './lib/toast'
import Audit from './pages/Audit'
import Dashboard from './pages/Dashboard'
import GatewayRoutes from './pages/GatewayRoutes'
import Login from './pages/Login'
import NotFound from './pages/NotFound'
import OrganizationDetail from './pages/OrganizationDetail'
import Organizations from './pages/Organizations'
import RouteDetail from './pages/RouteDetail'
import Routes from './pages/Routes'
import Settings from './pages/Settings'

function AppRoutes() {
  const { session } = useAuth()
  const location = useLocation()
  const path = location.path

  useEffect(() => {
    if (!session && path !== '/login') {
      navigate('/login', { replace: true })
    } else if (session && path === '/login') {
      navigate('/', { replace: true })
    }
  }, [session, path])

  useEffect(() => {
    window.scrollTo({ top: 0 })
  }, [path])

  if (!session) return <Login />
  if (path === '/login') return null

  let content: ReactNode = <NotFound />

  if (session.role === 'PLATFORM_ADMIN') {
    if (path === '/') {
      content = <Dashboard />
    } else if (path === '/organizations') {
      content = <Organizations />
    } else {
      const params = matchPath('/organizations/:id', path)
      if (params) content = <OrganizationDetail id={params.id} />
    }
  } else if (session.role === 'TENANT_ADMIN') {
    if (path === '/') {
      content = <Dashboard />
    } else if (path === '/routes') {
      content = <Routes />
    } else if (path === '/audit') {
      content = <Audit />
    } else if (path === '/settings') {
      content = <Settings />
    } else {
      const params = matchPath('/routes/:id', path)
      if (params) content = <RouteDetail id={params.id} />
    }
  } else if (path === '/') {
    content = <Dashboard />
  } else if (path === '/gateway') {
    content = <GatewayRoutes />
  }

  return <AppLayout path={path}>{content}</AppLayout>
}

export default function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </ToastProvider>
  )
}
