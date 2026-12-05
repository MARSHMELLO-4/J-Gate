import { useMemo, useState } from 'react'
import { api } from '../lib/api'
import { average, formatMs } from '../lib/format'
import { useAsync } from '../lib/hooks'
import { Icon } from '../components/Icon'
import {
  ActiveBadge,
  Card,
  EmptyState,
  ErrorBanner,
  PageHeader,
  SearchInput,
  StatCard,
  TableSkeletonRows,
} from '../components/ui'

export default function GatewayRoutes() {
  const routes = useAsync(api.gateway.routes, [])
  const [search, setSearch] = useState('')

  const list = useMemo(() => routes.data ?? [], [routes.data])
  const tenantCount = new Set(list.map((route) => route.organizationId)).size
  const loading = routes.loading && !routes.data

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase()
    if (!query) return list
    return list.filter(
      (route) =>
        route.name.toLowerCase().includes(query) ||
        route.routeId.toLowerCase().includes(query) ||
        route.pathPattern.toLowerCase().includes(query) ||
        route.targetBaseUrl.toLowerCase().includes(query) ||
        String(route.organizationId).includes(query),
    )
  }, [list, search])

  return (
    <div>
      <PageHeader
        title="Gateway routes"
        description="The configuration currently served by the smart gateway for every active tenant."
      />

      {routes.error && <ErrorBanner message={routes.error} onRetry={routes.reload} />}

      <div className="stat-grid stat-grid-compact">
        <StatCard label="Served routes" value={list.length} icon="route" loading={loading} />
        <StatCard
          label="Active"
          value={list.filter((route) => route.active).length}
          icon="zap"
          tone="success"
          loading={loading}
        />
        <StatCard label="Tenants" value={tenantCount} icon="building" tone="info" loading={loading} />
        <StatCard
          label="Avg. timeout"
          value={loading ? '—' : formatMs(average(list.map((route) => route.responseTimeoutMs)))}
          icon="clock"
          tone="warning"
          loading={loading}
        />
      </div>

      <Card className="table-card">
        <div className="toolbar">
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder="Search gateway routes…"
          />
          <span className="toolbar-spacer" />
          <span className="toolbar-count">
            {filtered.length} of {list.length}
          </span>
        </div>

        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Route</th>
                <th>Incoming path</th>
                <th>Upstream</th>
                <th>Methods</th>
                <th>Tenant</th>
                <th>Version</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <TableSkeletonRows rows={6} columns={7} />
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={7}>
                    <EmptyState
                      icon="server"
                      title={list.length === 0 ? 'No routes are being served' : 'No matching routes'}
                      description={
                        list.length === 0
                          ? 'Activate a route in an active tenant workspace to publish it to the gateway.'
                          : 'Try a different search term.'
                      }
                    />
                  </td>
                </tr>
              ) : (
                filtered.map((route) => (
                  <tr key={route.id}>
                    <td>
                      <div className="cell-identity">
                        <span className="route-avatar">
                          <Icon name="route" size={17} />
                        </span>
                        <div className="cell-stack">
                          <span className="cell-name">{route.name}</span>
                          <span className="cell-sub mono">{route.routeId}</span>
                        </div>
                      </div>
                    </td>
                    <td>
                      <span className="mono cell-path">{route.pathPattern}</span>
                    </td>
                    <td>
                      <div className="cell-stack">
                        <span className="cell-sub mono cell-truncate" title={route.targetBaseUrl}>
                          {route.targetBaseUrl}
                        </span>
                        <span className="cell-sub">
                          prefix <span className="mono">{route.targetPathPrefix}</span>
                        </span>
                      </div>
                    </td>
                    <td>
                      <div className="chip-row">
                        {route.allowedMethods.map((method) => (
                          <span key={method} className={`method-chip method-${method.toLowerCase()}`}>
                            {method}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td>
                      <span className="mono">#{route.organizationId}</span>
                    </td>
                    <td>
                      <span className="version-pill">v{route.configurationVersion}</span>
                    </td>
                    <td>
                      <ActiveBadge active={route.active} />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  )
}
