import { useEffect, useMemo, useState } from 'react'
import { api } from '../lib/api'
import { formatDateTime, formatMs } from '../lib/format'
import { useAsync } from '../lib/hooks'
import { navigate, useLocation } from '../lib/router'
import type { ApiRoute } from '../lib/types'
import { RouteEditor } from '../components/RouteEditor'
import { VersionHistory } from '../components/VersionHistory'
import { Icon } from '../components/Icon'
import {
  ActionsMenu,
  Button,
  Card,
  ConfirmDialog,
  Drawer,
  EmptyState,
  ErrorBanner,
  IconButton,
  PageHeader,
  SearchInput,
  Segmented,
  TableSkeletonRows,
  Toggle,
} from '../components/ui'
import { useToast } from '../lib/toast'

type RouteFilter = 'ALL' | 'ACTIVE' | 'INACTIVE'

export default function Routes() {
  const toast = useToast()
  const location = useLocation()
  const routes = useAsync(api.tenant.routes.list, [])
  const organization = useAsync(api.tenant.organization, [])

  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<RouteFilter>('ALL')
  const [editor, setEditor] = useState<{ open: boolean; route: ApiRoute | null }>({
    open: false,
    route: null,
  })
  const [versionsRoute, setVersionsRoute] = useState<ApiRoute | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<ApiRoute | null>(null)
  const [busyId, setBusyId] = useState<number | null>(null)
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    if (location.query.get('new') === '1') {
      setEditor({ open: true, route: null })
      navigate('/routes', { replace: true })
    }
  }, [location])

  const list = useMemo(() => routes.data ?? [], [routes.data])
  const counts = useMemo(
    () => ({
      ALL: list.length,
      ACTIVE: list.filter((route) => route.active).length,
      INACTIVE: list.filter((route) => !route.active).length,
    }),
    [list],
  )

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase()
    return list.filter((route) => {
      const matchesFilter =
        filter === 'ALL' || (filter === 'ACTIVE' ? route.active : !route.active)
      const matchesSearch =
        !query ||
        route.name.toLowerCase().includes(query) ||
        route.routeId.toLowerCase().includes(query) ||
        route.pathPattern.toLowerCase().includes(query) ||
        route.targetBaseUrl.toLowerCase().includes(query)
      return matchesFilter && matchesSearch
    })
  }, [list, search, filter])

  const loading = routes.loading && !routes.data
  const organizationSlug = organization.data?.slug ?? ''

  async function toggleRoute(route: ApiRoute, active: boolean) {
    setBusyId(route.id)
    try {
      await api.tenant.routes.setStatus(route.id, active)
      toast.success(`${route.name} ${active ? 'activated' : 'deactivated'}`)
      routes.reload()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not update route status')
    } finally {
      setBusyId(null)
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return
    setDeleting(true)
    try {
      await api.tenant.routes.remove(deleteTarget.id)
      toast.success(`${deleteTarget.name} was deleted`)
      setDeleteTarget(null)
      routes.reload()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not delete route')
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div>
      <PageHeader
        title="API routes"
        description="Match incoming tenant traffic, apply policies and forward it to upstream services."
        actions={
          <>
            <IconButton
              label="Refresh routes"
              icon="refresh"
              tone="secondary"
              onClick={routes.reload}
              className={routes.loading ? 'spin' : undefined}
            />
            <Button icon="plus" onClick={() => setEditor({ open: true, route: null })}>
              New route
            </Button>
          </>
        }
      />

      {routes.error && <ErrorBanner message={routes.error} onRetry={routes.reload} />}

      <Card className="table-card">
        <div className="toolbar">
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder="Search routes, paths or targets…"
          />
          <Segmented
            value={filter}
            onChange={setFilter}
            options={[
              { value: 'ALL', label: 'All', count: counts.ALL },
              { value: 'ACTIVE', label: 'Active', count: counts.ACTIVE },
              { value: 'INACTIVE', label: 'Inactive', count: counts.INACTIVE },
            ]}
          />
          <span className="toolbar-spacer" />
          <span className="toolbar-count">
            {filtered.length} of {list.length}
          </span>
        </div>

        <div className="table-wrap">
          <table className="table table-routes">
            <thead>
              <tr>
                <th>Route</th>
                <th>Incoming path</th>
                <th>Upstream</th>
                <th>Methods</th>
                <th>Policy</th>
                <th>Version</th>
                <th>Status</th>
                <th className="th-actions" aria-label="Actions" />
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <TableSkeletonRows rows={6} columns={8} />
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={8}>
                    <EmptyState
                      icon={list.length === 0 ? 'route' : 'search'}
                      title={list.length === 0 ? 'No API routes yet' : 'No matching routes'}
                      description={
                        list.length === 0
                          ? 'Publish your first route to start forwarding tenant requests.'
                          : 'Adjust the search term or filter to find a route.'
                      }
                      action={
                        list.length === 0 ? (
                          <Button
                            icon="plus"
                            onClick={() => setEditor({ open: true, route: null })}
                          >
                            New route
                          </Button>
                        ) : undefined
                      }
                    />
                  </td>
                </tr>
              ) : (
                filtered.map((route) => (
                  <tr
                    key={route.id}
                    className="table-row-clickable"
                    onClick={() => navigate(`/routes/${route.id}`)}
                  >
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
                      <div className="cell-stack">
                        <span className="cell-sub">
                          {route.requestsPerMinute === null
                            ? 'No rate limit'
                            : `${route.requestsPerMinute} rpm`}{' '}
                          · {formatMs(route.responseTimeoutMs)}
                        </span>
                        {route.idempotencyEnabled && (
                          <span className="mini-note">
                            <Icon name="shield" size={12} />
                            Idempotent
                          </span>
                        )}
                      </div>
                    </td>
                    <td>
                      <span className="version-pill">v{route.configurationVersion}</span>
                    </td>
                    <td onClick={(event) => event.stopPropagation()}>
                      <div className="status-toggle">
                        <Toggle
                          checked={route.active}
                          onChange={(value) => void toggleRoute(route, value)}
                          disabled={busyId === route.id}
                          label={`Toggle ${route.name}`}
                        />
                        <span className={route.active ? 'status-text active' : 'status-text'}>
                          {route.active ? 'Active' : 'Inactive'}
                        </span>
                      </div>
                    </td>
                    <td className="td-actions" onClick={(event) => event.stopPropagation()}>
                      <ActionsMenu
                        items={[
                          {
                            label: 'View details',
                            icon: 'external',
                            onSelect: () => navigate(`/routes/${route.id}`),
                          },
                          {
                            label: 'Edit route',
                            icon: 'edit',
                            onSelect: () => setEditor({ open: true, route }),
                          },
                          {
                            label: 'Version history',
                            icon: 'layers',
                            onSelect: () => setVersionsRoute(route),
                          },
                          {
                            label: 'Delete route',
                            icon: 'trash',
                            danger: true,
                            divider: true,
                            onSelect: () => setDeleteTarget(route),
                          },
                        ]}
                      />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>

      <div className="page-foot-note">
        <Icon name="info" size={14} />
        {organizationSlug
          ? `Every incoming path must begin with /${organizationSlug}/. Route changes create a new configuration version.`
          : 'Route changes create a new immutable configuration version each time you save.'}
      </div>

      <RouteEditor
        open={editor.open}
        route={editor.route}
        organizationSlug={organizationSlug}
        onClose={() => setEditor({ open: false, route: null })}
        onSaved={(_, mode) => {
          setEditor({ open: false, route: null })
          toast.success(mode === 'create' ? 'Route created' : 'New route version saved')
          routes.reload()
        }}
      />

      <Drawer
        open={Boolean(versionsRoute)}
        onClose={() => setVersionsRoute(null)}
        title="Version history"
        description={
          versionsRoute
            ? `${versionsRoute.name} · ${versionsRoute.routeId}`
            : undefined
        }
      >
        {versionsRoute && <VersionHistory routeId={versionsRoute.routeId} />}
      </Drawer>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete route"
        message={
          <>
            <strong>{deleteTarget?.name}</strong> and its configuration will be removed. The final
            state is preserved as a DELETED version in the history.
          </>
        }
        confirmLabel="Delete route"
        loading={deleting}
        onConfirm={() => void confirmDelete()}
        onClose={() => setDeleteTarget(null)}
      />

      <div className="route-meta-foot">
        {organization.data && (
          <span className="small-text">
            Workspace updated {formatDateTime(organization.data.updatedAt)}
          </span>
        )}
      </div>
    </div>
  )
}
