import { useState } from 'react'
import { api } from '../lib/api'
import { formatDateTime, formatMs } from '../lib/format'
import { useAsync } from '../lib/hooks'
import { navigate } from '../lib/router'
import { Icon } from '../components/Icon'
import { RouteEditor } from '../components/RouteEditor'
import { VersionHistory } from '../components/VersionHistory'
import {
  ActionsMenu,
  ActiveBadge,
  Badge,
  Button,
  Card,
  CardHeader,
  ConfirmDialog,
  ErrorBanner,
  IconButton,
  Toggle,
} from '../components/ui'
import { useToast } from '../lib/toast'

export default function RouteDetail({ id }: { id: string }) {
  const toast = useToast()
  const numericId = Number(id)
  const validId = Number.isFinite(numericId) && numericId > 0

  const route = useAsync(
    () =>
      validId
        ? api.tenant.routes.get(numericId)
        : Promise.reject(new Error('Invalid route identifier.')),
    [numericId, validId],
  )
  const organization = useAsync(api.tenant.organization, [])

  const [editorOpen, setEditorOpen] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [toggling, setToggling] = useState(false)

  const data = route.data

  async function toggleActive(active: boolean) {
    if (!data) return
    setToggling(true)
    try {
      await api.tenant.routes.setStatus(data.id, active)
      toast.success(`${data.name} ${active ? 'activated' : 'deactivated'}`)
      route.reload()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not update route status')
    } finally {
      setToggling(false)
    }
  }

  async function deleteRoute() {
    if (!data) return
    setDeleting(true)
    try {
      await api.tenant.routes.remove(data.id)
      toast.success(`${data.name} was deleted`)
      navigate('/routes')
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not delete route')
    } finally {
      setDeleting(false)
    }
  }

  if (route.error) {
    return (
      <div>
        <button type="button" className="back-link" onClick={() => navigate('/routes')}>
          <Icon name="arrow-left" size={15} />
          Back to routes
        </button>
        <ErrorBanner message={route.error} onRetry={route.reload} />
      </div>
    )
  }

  if (!data) {
    return (
      <div>
        <button type="button" className="back-link" onClick={() => navigate('/routes')}>
          <Icon name="arrow-left" size={15} />
          Back to routes
        </button>
        <div className="detail-hero detail-hero-loading">
          <span className="skeleton skeleton-avatar-lg" />
          <div className="detail-hero-copy">
            <span className="skeleton skeleton-title" />
            <span className="skeleton skeleton-line" />
          </div>
        </div>
        <Card>
          <div className="card-pad">
            <span className="skeleton skeleton-line" />
            <span className="skeleton skeleton-line" />
            <span className="skeleton skeleton-line" />
          </div>
        </Card>
      </div>
    )
  }

  return (
    <div>
      <button type="button" className="back-link" onClick={() => navigate('/routes')}>
        <Icon name="arrow-left" size={15} />
        Back to routes
      </button>

      <div className="detail-hero">
        <span className="route-avatar route-avatar-lg">
          <Icon name="route" size={24} />
        </span>
        <div className="detail-hero-copy">
          <div className="detail-hero-title">
            <h1>{data.name}</h1>
            <ActiveBadge active={data.active} />
            <span className="version-pill">v{data.configurationVersion}</span>
          </div>
          <div className="detail-hero-meta">
            <span className="mono">{data.routeId}</span>
            <span className="dot-separator" />
            <span className="mono">{data.pathPattern}</span>
            <span className="dot-separator" />
            <span>Updated {formatDateTime(data.updatedAt)}</span>
          </div>
        </div>
        <div className="detail-hero-actions">
          <div className="status-toggle">
            <Toggle
              checked={data.active}
              onChange={(value) => void toggleActive(value)}
              disabled={toggling}
              label="Toggle route status"
            />
            <span className={data.active ? 'status-text active' : 'status-text'}>
              {data.active ? 'Active' : 'Inactive'}
            </span>
          </div>
          <Button variant="secondary" icon="edit" onClick={() => setEditorOpen(true)}>
            Edit route
          </Button>
          <ActionsMenu
            items={[
              {
                label: data.active ? 'Deactivate route' : 'Activate route',
                icon: 'power',
                disabled: toggling,
                onSelect: () => void toggleActive(!data.active),
              },
              {
                label: 'Delete route',
                icon: 'trash',
                danger: true,
                divider: true,
                onSelect: () => setDeleteOpen(true),
              },
            ]}
          />
        </div>
      </div>

      <div className="detail-layout">
        <div className="detail-main">
          <Card>
            <CardHeader
              title="Route configuration"
              description="Matching, forwarding and runtime policies for this route."
            />
            <div className="detail-grid">
              <div className="detail-item span-2">
                <span>Incoming path pattern</span>
                <strong className="mono">{data.pathPattern}</strong>
              </div>
              <div className="detail-item">
                <span>Target base URL</span>
                <strong className="mono break-all">{data.targetBaseUrl}</strong>
              </div>
              <div className="detail-item">
                <span>Target path prefix</span>
                <strong className="mono">{data.targetPathPrefix}</strong>
              </div>
              <div className="detail-item">
                <span>Allowed methods</span>
                <div className="chip-row">
                  {data.allowedMethods.map((method) => (
                    <span key={method} className={`method-chip method-${method.toLowerCase()}`}>
                      {method}
                    </span>
                  ))}
                </div>
              </div>
              <div className="detail-item">
                <span>Rate limit</span>
                <strong>
                  {data.requestsPerMinute === null
                    ? 'No rate limit'
                    : `${data.requestsPerMinute} requests / minute`}
                </strong>
              </div>
              <div className="detail-item">
                <span>Response timeout</span>
                <strong>{formatMs(data.responseTimeoutMs)}</strong>
              </div>
              <div className="detail-item">
                <span>Idempotency</span>
                <Badge tone={data.idempotencyEnabled ? 'success' : 'neutral'} dot>
                  {data.idempotencyEnabled ? 'Enabled' : 'Disabled'}
                </Badge>
              </div>
            </div>
          </Card>

          <Card>
            <CardHeader
              title="Header rules"
              description="Headers rewritten by the gateway on the way in or out."
              actions={<Badge tone="neutral">{data.headerRules.length}</Badge>}
            />
            {data.headerRules.length === 0 ? (
              <div className="card-pad">
                <div className="rule-empty">
                  No header rules configured. Requests and responses pass through untouched.
                </div>
              </div>
            ) : (
              <div className="table-wrap">
                <table className="table table-compact">
                  <thead>
                    <tr>
                      <th>Direction</th>
                      <th>Action</th>
                      <th>Header</th>
                      <th>Value</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.headerRules.map((rule) => (
                      <tr key={rule.id}>
                        <td>
                          <Badge tone={rule.direction === 'REQUEST' ? 'info' : 'primary'}>
                            {rule.direction.toLowerCase()}
                          </Badge>
                        </td>
                        <td>
                          <span className="mono small-text">{rule.action}</span>
                        </td>
                        <td>
                          <span className="mono">{rule.headerName}</span>
                        </td>
                        <td>
                          <span className="mono cell-sub">
                            {rule.headerValue ?? <span className="muted-text">—</span>}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>

          <Card>
            <CardHeader
              title="Configuration history"
              description="Immutable snapshots created every time this route changes."
              actions={<IconButton label="Refresh history" icon="refresh" onClick={route.reload} />}
            />
            <div className="card-pad">
              <VersionHistory routeId={data.routeId} key={data.configurationVersion} />
            </div>
          </Card>
        </div>

        <aside className="detail-side">
          <Card>
            <CardHeader title="Identity" description="Internal route and tenant record." />
            <div className="detail-grid detail-grid-single">
              <div className="detail-item">
                <span>Route primary key</span>
                <strong className="mono">#{data.id}</strong>
              </div>
              <div className="detail-item">
                <span>Organization</span>
                <strong className="mono">
                  {organization.data ? `${organization.data.name} (#${data.organizationId})` : `#${data.organizationId}`}
                </strong>
              </div>
              <div className="detail-item">
                <span>Configuration version</span>
                <strong>v{data.configurationVersion}</strong>
              </div>
              <div className="detail-item">
                <span>Created</span>
                <strong>{formatDateTime(data.createdAt)}</strong>
              </div>
              <div className="detail-item">
                <span>Last updated</span>
                <strong>{formatDateTime(data.updatedAt)}</strong>
              </div>
            </div>
          </Card>

          <Card>
            <CardHeader title="How it resolves" description="Gateway resolution order." />
            <div className="card-pad">
              <ol className="steps">
                <li>
                  <span className="step-index">1</span>
                  <span>
                    Match <code className="mono">{data.pathPattern}</code> under the tenant prefix.
                  </span>
                </li>
                <li>
                  <span className="step-index">2</span>
                  <span>
                    Allow only {data.allowedMethods.join(', ')} requests.
                  </span>
                </li>
                <li>
                  <span className="step-index">3</span>
                  <span>
                    Forward to <code className="mono">{data.targetBaseUrl}{data.targetPathPrefix}</code>.
                  </span>
                </li>
              </ol>
            </div>
          </Card>

          <Card className="danger-card">
            <CardHeader title="Danger zone" description="Remove this route from the gateway." />
            <div className="card-pad">
              <Button variant="danger" icon="trash" onClick={() => setDeleteOpen(true)}>
                Delete route
              </Button>
            </div>
          </Card>
        </aside>
      </div>

      <RouteEditor
        open={editorOpen}
        route={data}
        organizationSlug={organization.data?.slug ?? ''}
        onClose={() => setEditorOpen(false)}
        onSaved={() => {
          setEditorOpen(false)
          toast.success('New route version saved')
          route.reload()
        }}
      />

      <ConfirmDialog
        open={deleteOpen}
        title="Delete route"
        message={
          <>
            <strong>{data.name}</strong> will be removed from the gateway. A final DELETED snapshot
            stays in the version history.
          </>
        }
        confirmLabel="Delete route"
        loading={deleting}
        onConfirm={() => void deleteRoute()}
        onClose={() => setDeleteOpen(false)}
      />
    </div>
  )
}
