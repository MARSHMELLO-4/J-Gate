import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import type { ReactNode } from 'react'
import {
  average,
  formatDateTime,
  formatMs,
  greeting,
  organizationStatusLabel,
  pluralize,
  titleCase,
} from '../lib/format'
import { useAsync } from '../lib/hooks'
import type { AsyncResult } from '../lib/hooks'
import { Link, navigate } from '../lib/router'
import type { HealthResponse } from '../lib/types'
import { Icon } from '../components/Icon'
import {
  ActiveBadge,
  Badge,
  Button,
  Card,
  CardHeader,
  EmptyState,
  ErrorBanner,
  IconButton,
  StatCard,
  StatusBadge,
  statusTone,
} from '../components/ui'

const today = new Intl.DateTimeFormat('en-GB', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
}).format(new Date())

export default function Dashboard() {
  const { session } = useAuth()
  if (!session) return null

  if (session.role === 'PLATFORM_ADMIN') return <PlatformDashboard username={session.username} />
  if (session.role === 'TENANT_ADMIN') return <TenantDashboard username={session.username} />
  return <GatewayDashboard username={session.username} />
}

function DashboardHero({
  username,
  description,
  actions,
}: {
  username: string
  description: string
  actions: ReactNode
}) {
  return (
    <section className="dashboard-hero">
      <div className="dashboard-hero-copy">
        <span className="dashboard-eyebrow">{today}</span>
        <h1>
          {greeting()}, <span>{username}</span>
        </h1>
        <p>{description}</p>
      </div>
      <div className="dashboard-hero-actions">{actions}</div>
    </section>
  )
}

function ServiceHealthCard({ health }: { health: AsyncResult<HealthResponse> }) {
  const online = Boolean(health.data) && !health.error
  return (
    <Card className="health-panel">
      <CardHeader
        title="Service health"
        description="Live status of the management control plane."
        actions={
          <IconButton
            label="Refresh service health"
            icon="refresh"
            onClick={health.reload}
            className={health.loading ? 'spin' : undefined}
          />
        }
      />
      <div className="health-panel-body">
        <span className={`health-orb ${online ? 'online' : 'offline'}`}>
          <Icon name="server" size={20} />
        </span>
        <div className="health-panel-copy">
          <div className="health-panel-name">
            {health.data?.serviceName ?? 'API Management service'}
            <Badge tone={online ? 'success' : health.loading ? 'warning' : 'danger'} dot>
              {health.loading && !health.data ? 'Checking' : online ? 'Online' : 'Offline'}
            </Badge>
          </div>
          <p>{health.data?.serviceDescription ?? 'Waiting for the health endpoint…'}</p>
          <span className="health-panel-meta">
            {health.error
              ? health.error
              : `Status: ${health.data?.serviceStatus ?? 'unknown'} · refreshed every minute`}
          </span>
        </div>
      </div>
    </Card>
  )
}

/* ------------------------------------------------------------ Platform view */

function PlatformDashboard({ username }: { username: string }) {
  const organizations = useAsync(api.organizations.list, [])
  const health = useAsync(api.health, [])

  const list = organizations.data ?? []
  const active = list.filter((item) => item.status === 'ACTIVE').length
  const pending = list.filter((item) => item.status === 'PENDING').length
  const suspended = list.filter((item) => item.status === 'SUSPENDED').length
  const total = list.length

  const recent = [...list]
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, 5)

  const loading = organizations.loading && !organizations.data

  const distribution = [
    { label: 'Active', value: active, tone: 'success' },
    { label: 'Pending', value: pending, tone: 'warning' },
    { label: 'Suspended', value: suspended, tone: 'danger' },
  ]

  return (
    <div className="dashboard">
      <DashboardHero
        username={username}
        description="Here is the state of your tenant portfolio and the control plane."
        actions={
          <>
            <Button icon="plus" onClick={() => navigate('/organizations?new=1')}>
              New organization
            </Button>
            <Button variant="secondary" icon="building" onClick={() => navigate('/organizations')}>
              All organizations
            </Button>
          </>
        }
      />

      {organizations.error && (
        <ErrorBanner message={organizations.error} onRetry={organizations.reload} />
      )}

      <div className="stat-grid">
        <StatCard label="Organizations" value={total} icon="building" loading={loading} hint="Excluding deleted tenants" />
        <StatCard
          label="Active tenants"
          value={active}
          icon="check-circle"
          tone="success"
          loading={loading}
          hint="Serving production traffic"
        />
        <StatCard
          label="Awaiting activation"
          value={pending}
          icon="clock"
          tone="warning"
          loading={loading}
          hint="Provisioned but not live"
        />
        <StatCard
          label="Suspended"
          value={suspended}
          icon="alert"
          tone="danger"
          loading={loading}
          hint="Access currently blocked"
        />
      </div>

      <div className="dashboard-grid">
        <Card>
          <CardHeader
            title="Recent organizations"
            description="The newest tenant workspaces on the platform."
            actions={
              <Link to="/organizations" className="link-button">
                View all
                <Icon name="chevron-right" size={14} />
              </Link>
            }
          />
          {organizations.error ? (
            <div className="card-pad">
              <ErrorBanner message={organizations.error} onRetry={organizations.reload} />
            </div>
          ) : loading ? (
            <div className="recent-list">
              {[0, 1, 2, 3].map((item) => (
                <div className="recent-row" key={item}>
                  <span className="skeleton skeleton-avatar" />
                  <span className="skeleton skeleton-line" />
                </div>
              ))}
            </div>
          ) : recent.length === 0 ? (
            <EmptyState
              icon="building"
              title="No organizations yet"
              description="Create your first tenant workspace to get started."
              action={
                <Button icon="plus" onClick={() => navigate('/organizations?new=1')}>
                  New organization
                </Button>
              }
            />
          ) : (
            <div className="recent-list">
              {recent.map((organization) => (
                <Link
                  key={organization.id}
                  to={`/organizations/${organization.id}`}
                  className="recent-row"
                >
                  <span className="avatar">{organization.name.charAt(0).toUpperCase()}</span>
                  <span className="recent-main">
                    <span className="recent-title">{organization.name}</span>
                    <span className="recent-sub mono">/{organization.slug}</span>
                  </span>
                  <StatusBadge status={organization.status} />
                  <span className="recent-date">{formatDateTime(organization.createdAt)}</span>
                  <Icon name="chevron-right" size={16} className="recent-chevron" />
                </Link>
              ))}
            </div>
          )}
        </Card>

        <div className="dashboard-side">
          <Card>
            <CardHeader
              title="Portfolio mix"
              description={`${total} ${pluralize(total, 'tenant')} across the platform.`}
            />
            <div className="card-pad">
              <div className="dist-bar" aria-hidden="true">
                {total === 0 ? (
                  <span className="dist-segment dist-empty" />
                ) : (
                  distribution.map((item) =>
                    item.value > 0 ? (
                      <span
                        key={item.label}
                        className={`dist-segment dist-${item.tone}`}
                        style={{ width: `${(item.value / total) * 100}%` }}
                      />
                    ) : null,
                  )
                )}
              </div>
              <ul className="dist-legend">
                {distribution.map((item) => (
                  <li key={item.label}>
                    <span className={`dist-dot dist-${item.tone}`} />
                    <span>{item.label}</span>
                    <strong>{item.value}</strong>
                  </li>
                ))}
              </ul>
              {pending > 0 && (
                <button
                  type="button"
                  className="quick-row"
                  onClick={() => navigate('/organizations?status=PENDING')}
                >
                  <span className="quick-icon quick-warning">
                    <Icon name="clock" size={16} />
                  </span>
                  <span className="quick-copy">
                    <strong>Review pending tenants</strong>
                    <span>{pending} waiting for activation</span>
                  </span>
                  <Icon name="chevron-right" size={16} />
                </button>
              )}
            </div>
          </Card>

          <ServiceHealthCard health={health} />
        </div>
      </div>
    </div>
  )
}

/* -------------------------------------------------------------- Tenant view */

function TenantDashboard({ username }: { username: string }) {
  const organization = useAsync(api.tenant.organization, [])
  const routes = useAsync(api.tenant.routes.list, [])
  const audits = useAsync(api.tenant.audits, [])
  const health = useAsync(api.health, [])

  const list = routes.data ?? []
  const active = list.filter((route) => route.active).length
  const idempotent = list.filter((route) => route.idempotencyEnabled).length
  const avgTimeout = average(list.map((route) => route.responseTimeoutMs))
  const loading = routes.loading && !routes.data

  const recentRoutes = [...list]
    .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
    .slice(0, 5)

  const recentAudits = (audits.data ?? []).slice(0, 5)

  return (
    <div className="dashboard">
      <DashboardHero
        username={username}
        description={
          organization.data
            ? `Managing ${organization.data.name} — ${organizationStatusLabel(organization.data.status).toLowerCase()} workspace.`
            : 'Here is what is happening in your workspace today.'
        }
        actions={
          <>
            <Button icon="plus" onClick={() => navigate('/routes?new=1')}>
              New route
            </Button>
            <Button variant="secondary" icon="activity" onClick={() => navigate('/audit')}>
              Audit trail
            </Button>
          </>
        }
      />

      {organization.error && (
        <ErrorBanner message={organization.error} onRetry={organization.reload} />
      )}

      <div className="stat-grid">
        <StatCard label="API routes" value={list.length} icon="route" loading={loading} hint="Configured in this workspace" />
        <StatCard
          label="Active routes"
          value={active}
          icon="zap"
          tone="success"
          loading={loading}
          hint={`${list.length - active} inactive`}
        />
        <StatCard
          label="Idempotent routes"
          value={idempotent}
          icon="shield"
          tone="info"
          loading={loading}
          hint="Retry-safe request handling"
        />
        <StatCard
          label="Avg. timeout"
          value={loading ? '—' : formatMs(avgTimeout)}
          icon="clock"
          tone="warning"
          loading={loading}
          hint="Across all routes"
        />
      </div>

      <div className="dashboard-grid">
        <Card>
          <CardHeader
            title="Recently updated routes"
            description="Your latest route configuration changes."
            actions={
              <Link to="/routes" className="link-button">
                View all
                <Icon name="chevron-right" size={14} />
              </Link>
            }
          />
          {routes.error ? (
            <div className="card-pad">
              <ErrorBanner message={routes.error} onRetry={routes.reload} />
            </div>
          ) : loading ? (
            <div className="recent-list">
              {[0, 1, 2, 3].map((item) => (
                <div className="recent-row" key={item}>
                  <span className="skeleton skeleton-avatar" />
                  <span className="skeleton skeleton-line" />
                </div>
              ))}
            </div>
          ) : recentRoutes.length === 0 ? (
            <EmptyState
              icon="route"
              title="No routes configured"
              description="Create your first API route to start forwarding traffic."
              action={
                <Button icon="plus" onClick={() => navigate('/routes?new=1')}>
                  New route
                </Button>
              }
            />
          ) : (
            <div className="recent-list">
              {recentRoutes.map((route) => (
                <Link key={route.id} to={`/routes/${route.id}`} className="recent-row">
                  <span className="route-avatar">
                    <Icon name="route" size={17} />
                  </span>
                  <span className="recent-main">
                    <span className="recent-title">{route.name}</span>
                    <span className="recent-sub mono">{route.pathPattern}</span>
                  </span>
                  <span className="version-pill">v{route.configurationVersion}</span>
                  <ActiveBadge active={route.active} />
                  <Icon name="chevron-right" size={16} className="recent-chevron" />
                </Link>
              ))}
            </div>
          )}
        </Card>

        <div className="dashboard-side">
          <Card>
            <CardHeader
              title="Workspace"
              description="Your tenant identity and limits."
              actions={
                <Link to="/settings" className="link-button">
                  Settings
                  <Icon name="chevron-right" size={14} />
                </Link>
              }
            />
            {organization.data ? (
              <div className="card-pad workspace-summary">
                <div className="workspace-identity">
                  <span className="avatar avatar-lg">
                    {organization.data.name.charAt(0).toUpperCase()}
                  </span>
                  <div>
                    <div className="workspace-name">{organization.data.name}</div>
                    <div className="workspace-slug mono">/{organization.data.slug}</div>
                  </div>
                  <StatusBadge status={organization.data.status} />
                </div>
                <div className="workspace-facts">
                  <div>
                    <span>Rate limit</span>
                    <strong>
                      {list.some((route) => route.requestsPerMinute !== null)
                        ? `${Math.max(
                            ...list.map((route) => route.requestsPerMinute ?? 0),
                          )} rpm max`
                        : 'No limits set'}
                    </strong>
                  </div>
                  <div>
                    <span>Methods in use</span>
                    <strong>
                      {new Set(list.flatMap((route) => route.allowedMethods)).size || 0}
                    </strong>
                  </div>
                </div>
              </div>
            ) : (
              <div className="card-pad">
                <span className="skeleton skeleton-line" />
                <span className="skeleton skeleton-line" />
              </div>
            )}
          </Card>

          <Card>
            <CardHeader
              title="Recent activity"
              description="Latest entries in the audit trail."
              actions={
                <Link to="/audit" className="link-button">
                  View all
                  <Icon name="chevron-right" size={14} />
                </Link>
              }
            />
            {audits.error ? (
              <div className="card-pad">
                <ErrorBanner message={audits.error} onRetry={audits.reload} />
              </div>
            ) : recentAudits.length === 0 ? (
              <div className="card-pad">
                <p className="muted-text">No audit activity recorded yet.</p>
              </div>
            ) : (
              <ul className="activity-list">
                {recentAudits.map((record) => (
                  <li key={record.id} className="activity-row">
                    <span className={`activity-dot activity-${statusTone(record.result)}`} />
                    <div className="activity-copy">
                      <span className="activity-action">{titleCase(record.action)}</span>
                      <span className="activity-meta">
                        {record.actor} · {formatDateTime(record.createdAt)}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <ServiceHealthCard health={health} />
        </div>
      </div>
    </div>
  )
}

/* ------------------------------------------------------------- Gateway view */

function GatewayDashboard({ username }: { username: string }) {
  const routes = useAsync(api.gateway.routes, [])
  const health = useAsync(api.health, [])

  const list = routes.data ?? []
  const active = list.filter((route) => route.active).length
  const tenants = new Set(list.map((route) => route.organizationId)).size
  const loading = routes.loading && !routes.data

  return (
    <div className="dashboard">
      <DashboardHero
        username={username}
        description="Runtime view of every route currently served by the gateway."
        actions={
          <Button variant="secondary" icon="refresh" onClick={routes.reload} loading={routes.loading}>
            Refresh
          </Button>
        }
      />

      {routes.error && <ErrorBanner message={routes.error} onRetry={routes.reload} />}

      <div className="stat-grid">
        <StatCard label="Served routes" value={list.length} icon="route" loading={loading} />
        <StatCard label="Active routes" value={active} icon="zap" tone="success" loading={loading} />
        <StatCard label="Tenants" value={tenants} icon="building" tone="info" loading={loading} />
        <StatCard
          label="Median timeout"
          value={loading ? '—' : formatMs(average(list.map((route) => route.responseTimeoutMs)))}
          icon="clock"
          tone="warning"
          loading={loading}
        />
      </div>

      <div className="dashboard-grid">
        <Card>
          <CardHeader
            title="Active gateway configuration"
            description="Routes published to the smart gateway service."
            actions={
              <Link to="/gateway" className="link-button">
                Open list
                <Icon name="chevron-right" size={14} />
              </Link>
            }
          />
          {loading ? (
            <div className="recent-list">
              {[0, 1, 2, 3].map((item) => (
                <div className="recent-row" key={item}>
                  <span className="skeleton skeleton-avatar" />
                  <span className="skeleton skeleton-line" />
                </div>
              ))}
            </div>
          ) : list.length === 0 ? (
            <EmptyState
              icon="server"
              title="No active routes"
              description="Routes appear here once a tenant activates them."
            />
          ) : (
            <div className="recent-list">
              {list.slice(0, 5).map((route) => (
                <div key={route.id} className="recent-row">
                  <span className="route-avatar">
                    <Icon name="route" size={17} />
                  </span>
                  <span className="recent-main">
                    <span className="recent-title">{route.name}</span>
                    <span className="recent-sub mono">{route.pathPattern}</span>
                  </span>
                  <Badge tone="neutral">Tenant #{route.organizationId}</Badge>
                  <ActiveBadge active={route.active} />
                </div>
              ))}
            </div>
          )}
        </Card>

        <div className="dashboard-side">
          <ServiceHealthCard health={health} />
        </div>
      </div>
    </div>
  )
}
