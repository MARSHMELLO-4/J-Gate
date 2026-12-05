import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import { initials, roleLabel } from '../lib/format'
import { useAsync } from '../lib/hooks'
import { Link, navigate } from '../lib/router'
import { BrandMark, Icon } from './Icon'
import type { IconName } from './Icon'
import { IconButton } from './ui'

interface NavItem {
  to: string
  label: string
  icon: IconName
  active: boolean
}

interface NavGroup {
  label: string
  items: NavItem[]
}

function buildNav(role: string, path: string): NavGroup[] {
  const overview: NavGroup = {
    label: 'Overview',
    items: [
      {
        to: '/',
        label: 'Dashboard',
        icon: 'dashboard',
        active: path === '/',
      },
    ],
  }

  if (role === 'PLATFORM_ADMIN') {
    return [
      overview,
      {
        label: 'Platform',
        items: [
          {
            to: '/organizations',
            label: 'Organizations',
            icon: 'building',
            active: path.startsWith('/organizations'),
          },
        ],
      },
    ]
  }

  if (role === 'TENANT_ADMIN') {
    return [
      overview,
      {
        label: 'Workspace',
        items: [
          {
            to: '/routes',
            label: 'API routes',
            icon: 'route',
            active: path.startsWith('/routes'),
          },
          {
            to: '/audit',
            label: 'Audit trail',
            icon: 'audit',
            active: path === '/audit',
          },
        ],
      },
      {
        label: 'Account',
        items: [
          {
            to: '/settings',
            label: 'Workspace settings',
            icon: 'settings',
            active: path === '/settings',
          },
        ],
      },
    ]
  }

  return [
    overview,
    {
      label: 'Runtime',
      items: [
        {
          to: '/gateway',
          label: 'Gateway routes',
          icon: 'server',
          active: path === '/gateway',
        },
      ],
    },
  ]
}

function pageTitle(path: string): string {
  if (path === '/') return 'Dashboard'
  if (path === '/organizations') return 'Organizations'
  if (path.startsWith('/organizations/')) return 'Organization details'
  if (path === '/routes') return 'API routes'
  if (path.startsWith('/routes/')) return 'Route details'
  if (path === '/audit') return 'Audit trail'
  if (path === '/settings') return 'Workspace settings'
  if (path === '/gateway') return 'Gateway routes'
  return 'Page not found'
}

const docsUrl =
  (import.meta.env.VITE_DOCS_URL as string | undefined) ??
  'http://localhost:8081/swagger-ui.html'

export function AppLayout({ path, children }: { path: string; children: ReactNode }) {
  const { session, logout } = useAuth()
  const [menuOpen, setMenuOpen] = useState(false)
  const [theme, setTheme] = useState<'light' | 'dark'>(() =>
    document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light',
  )

  const health = useAsync(api.health, [])

  useEffect(() => {
    const timer = window.setInterval(health.reload, 60000)
    return () => window.clearInterval(timer)
  }, [health.reload])

  useEffect(() => {
    setMenuOpen(false)
  }, [path])

  const title = pageTitle(path)

  useEffect(() => {
    document.title = `${title} · J-Gate`
  }, [title])

  if (!session) return null

  const online = Boolean(health.data) && !health.error
  const healthLabel = health.loading && !health.data
    ? 'Checking…'
    : online
      ? 'Online'
      : 'Unreachable'

  function toggleTheme() {
    const next = theme === 'dark' ? 'light' : 'dark'
    setTheme(next)
    document.documentElement.setAttribute('data-theme', next)
    localStorage.setItem('jgate.theme', next)
  }

  function handleLogout() {
    logout()
    navigate('/login', { replace: true })
  }

  const nav = buildNav(session.role, path)
  const roleShort =
    session.role === 'PLATFORM_ADMIN'
      ? 'Platform'
      : session.role === 'TENANT_ADMIN'
        ? 'Tenant'
        : 'Gateway'

  return (
    <div className="app-shell">
      {menuOpen && (
        <button
          type="button"
          className="sidebar-scrim"
          aria-label="Close navigation"
          onClick={() => setMenuOpen(false)}
        />
      )}

      <aside className={`sidebar${menuOpen ? ' sidebar-open' : ''}`}>
        <div className="sidebar-top">
          <Link to="/" className="brand">
            <BrandMark />
            <span className="brand-text">
              <strong>J-Gate</strong>
              <small>API control plane</small>
            </span>
          </Link>
          <IconButton
            label="Close navigation"
            icon="x"
            className="sidebar-close"
            onClick={() => setMenuOpen(false)}
          />
        </div>

        <nav className="sidebar-nav" aria-label="Main navigation">
          {nav.map((group) => (
            <div className="nav-group" key={group.label}>
              <div className="nav-label">{group.label}</div>
              {group.items.map((item) => (
                <Link
                  key={item.to}
                  to={item.to}
                  className={`nav-item${item.active ? ' nav-item-active' : ''}`}
                >
                  <Icon name={item.icon} size={18} />
                  <span>{item.label}</span>
                </Link>
              ))}
            </div>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <button
            type="button"
            className="health-card"
            onClick={health.reload}
            title="Refresh service health"
          >
            <span
              className={`health-dot ${
                online ? 'health-online' : health.loading ? 'health-checking' : 'health-offline'
              }`}
            />
            <span className="health-copy">
              <span className="health-name">
                {health.data?.serviceName ?? 'API Management'}
              </span>
              <span className="health-status">{healthLabel}</span>
            </span>
            <Icon
              name="refresh"
              size={14}
              className={health.loading ? 'spin' : undefined}
            />
          </button>

          <div className="sidebar-user">
            <span className="avatar avatar-sm">{initials(session.username)}</span>
            <div className="sidebar-user-copy">
              <span className="sidebar-user-name">{session.username}</span>
              <span className="sidebar-user-role">{roleLabel(session.role)}</span>
            </div>
            <IconButton label="Sign out" icon="logout" onClick={handleLogout} />
          </div>
        </div>
      </aside>

      <div className="main-area">
        <header className="topbar">
          <div className="topbar-left">
            <IconButton
              label="Open navigation"
              icon="menu"
              className="sidebar-toggle"
              onClick={() => setMenuOpen(true)}
            />
            <div className="topbar-heading">
              <span className="topbar-kicker">J-Gate control plane</span>
              <span className="topbar-title">{title}</span>
            </div>
          </div>

          <div className="topbar-right">
            <span className="role-chip">
              <Icon name="shield" size={14} />
              {roleShort}
            </span>
            <a
              className="btn btn-ghost btn-sm topbar-docs"
              href={docsUrl}
              target="_blank"
              rel="noreferrer"
            >
              <Icon name="code" size={15} />
              API docs
              <Icon name="external" size={13} />
            </a>
            <IconButton
              label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
              icon={theme === 'dark' ? 'sun' : 'moon'}
              onClick={toggleTheme}
            />
          </div>
        </header>

        <main className="page">{children}</main>
      </div>
    </div>
  )
}
