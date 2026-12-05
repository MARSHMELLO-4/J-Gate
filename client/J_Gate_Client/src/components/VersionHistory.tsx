import { useState } from 'react'
import { api } from '../lib/api'
import { formatDateTime, prettyJson, titleCase } from '../lib/format'
import { useAsync } from '../lib/hooks'
import { Badge, CopyButton, EmptyState, ErrorBanner, Skeleton, statusTone } from './ui'
import { Icon } from './Icon'

export function VersionHistory({ routeId }: { routeId: string }) {
  const versions = useAsync(() => api.tenant.routes.versions(routeId), [routeId])
  const [expanded, setExpanded] = useState<number | null>(null)

  if (versions.error) {
    return <ErrorBanner message={versions.error} onRetry={versions.reload} />
  }

  if (versions.loading && !versions.data) {
    return (
      <div className="version-loading">
        {[0, 1, 2].map((item) => (
          <div className="version-card" key={item}>
            <Skeleton className="skeleton-title" />
            <Skeleton className="skeleton-line" />
          </div>
        ))}
      </div>
    )
  }

  const items = versions.data ?? []
  if (items.length === 0) {
    return (
      <EmptyState
        icon="layers"
        title="No versions recorded"
        description="Configuration versions appear here as soon as the route is created or changed."
      />
    )
  }

  return (
    <div className="timeline">
      {items.map((version) => {
        const open = expanded === version.id
        return (
          <article className="timeline-item" key={version.id}>
            <div className="timeline-marker" aria-hidden="true" />
            <div className="version-card">
              <div className="version-head">
                <div className="version-title-row">
                  <span className="version-number">v{version.versionNumber}</span>
                  <Badge tone={statusTone(version.changeType)}>
                    {titleCase(version.changeType)}
                  </Badge>
                </div>
                <span className="version-date">
                  <Icon name="clock" size={13} />
                  {formatDateTime(version.createdAt)}
                </span>
              </div>

              <div className="version-actions">
                <button
                  type="button"
                  className="link-button"
                  onClick={() => setExpanded(open ? null : version.id)}
                  aria-expanded={open}
                >
                  <Icon name={open ? 'chevron-down' : 'chevron-right'} size={14} />
                  {open ? 'Hide snapshot' : 'View snapshot'}
                </button>
                <CopyButton value={prettyJson(version.configurationSnapshot)} label="Copy snapshot" />
              </div>

              {open && (
                <pre className="code-block">{prettyJson(version.configurationSnapshot)}</pre>
              )}
            </div>
          </article>
        )
      })}
    </div>
  )
}
