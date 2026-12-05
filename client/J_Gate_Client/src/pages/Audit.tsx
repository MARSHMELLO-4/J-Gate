import { useMemo, useState } from 'react'
import { api } from '../lib/api'
import { average, formatDateTime, formatMs, titleCase } from '../lib/format'
import { useAsync } from '../lib/hooks'
import type { AuditRecord } from '../lib/types'
import { Icon } from '../components/Icon'
import {
  Card,
  CopyButton,
  EmptyState,
  ErrorBanner,
  Modal,
  PageHeader,
  ResultBadge,
  SearchInput,
  Segmented,
  StatCard,
  TableSkeletonRows,
} from '../components/ui'

type ResultFilter = 'ALL' | 'SUCCESS' | 'FAILURE'

function isSuccess(result: string): boolean {
  return result.toUpperCase().includes('SUCCESS')
}

export default function Audit() {
  const audits = useAsync(api.tenant.audits, [])
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<ResultFilter>('ALL')
  const [selected, setSelected] = useState<AuditRecord | null>(null)

  const list = useMemo(() => audits.data ?? [], [audits.data])
  const successCount = list.filter((record) => isSuccess(record.result)).length
  const failureCount = list.length - successCount

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase()
    return list.filter((record) => {
      const matchesFilter =
        filter === 'ALL' ||
        (filter === 'SUCCESS' ? isSuccess(record.result) : !isSuccess(record.result))
      const matchesSearch =
        !query ||
        record.actor.toLowerCase().includes(query) ||
        record.action.toLowerCase().includes(query) ||
        record.resourceType.toLowerCase().includes(query) ||
        record.resourceId.toLowerCase().includes(query) ||
        (record.details ?? '').toLowerCase().includes(query)
      return matchesFilter && matchesSearch
    })
  }, [list, search, filter])

  const loading = audits.loading && !audits.data

  return (
    <div>
      <PageHeader
        title="Audit trail"
        description="A complete, immutable record of control-plane operations in your workspace."
      />

      {audits.error && <ErrorBanner message={audits.error} onRetry={audits.reload} />}

      <div className="stat-grid stat-grid-compact">
        <StatCard
          label="Recorded events"
          value={list.length}
          icon="audit"
          loading={loading}
          hint="All control-plane operations"
        />
        <StatCard
          label="Successful"
          value={successCount}
          icon="check-circle"
          tone="success"
          loading={loading}
          hint="Completed without error"
        />
        <StatCard
          label="Failed"
          value={failureCount}
          icon="alert"
          tone={failureCount > 0 ? 'danger' : 'info'}
          loading={loading}
          hint="Rejected or errored operations"
        />
        <StatCard
          label="Avg. duration"
          value={loading ? '—' : formatMs(average(list.map((record) => record.durationMs)))}
          icon="clock"
          tone="warning"
          loading={loading}
          hint="Control-plane processing time"
        />
      </div>

      <Card className="table-card">
        <div className="toolbar">
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder="Search actor, action or resource…"
          />
          <Segmented
            value={filter}
            onChange={setFilter}
            options={[
              { value: 'ALL', label: 'All', count: list.length },
              { value: 'SUCCESS', label: 'Success', count: successCount },
              { value: 'FAILURE', label: 'Failure', count: failureCount },
            ]}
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
                <th>Timestamp</th>
                <th>Actor</th>
                <th>Action</th>
                <th>Resource</th>
                <th>Result</th>
                <th>Duration</th>
                <th className="th-actions" aria-label="Details" />
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <TableSkeletonRows rows={7} columns={7} />
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={7}>
                    <EmptyState
                      icon="audit"
                      title={list.length === 0 ? 'No audit records yet' : 'No matching events'}
                      description={
                        list.length === 0
                          ? 'Operations such as creating or updating routes will appear here.'
                          : 'Try a different search term or result filter.'
                      }
                    />
                  </td>
                </tr>
              ) : (
                filtered.map((record) => (
                  <tr
                    key={record.id}
                    className="table-row-clickable"
                    onClick={() => setSelected(record)}
                  >
                    <td className="cell-muted cell-nowrap">{formatDateTime(record.createdAt)}</td>
                    <td>
                      <span className="actor-cell">
                        <span className="avatar avatar-xs">
                          {record.actor.charAt(0).toUpperCase()}
                        </span>
                        {record.actor}
                      </span>
                    </td>
                    <td>
                      <span className="mono action-cell">{titleCase(record.action)}</span>
                    </td>
                    <td>
                      <div className="cell-stack">
                        <span>{titleCase(record.resourceType)}</span>
                        <span className="cell-sub mono">{record.resourceId}</span>
                      </div>
                    </td>
                    <td>
                      <ResultBadge result={record.result} />
                    </td>
                    <td className="cell-muted cell-nowrap">{formatMs(record.durationMs)}</td>
                    <td className="td-actions">
                      <Icon name="chevron-right" size={16} />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>

      <Modal
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title="Audit event"
        description={selected ? `Event #${selected.id}` : undefined}
        size="lg"
      >
        {selected && (
          <div className="audit-detail">
            <div className="detail-grid">
              <div className="detail-item">
                <span>Timestamp</span>
                <strong>{formatDateTime(selected.createdAt)}</strong>
              </div>
              <div className="detail-item">
                <span>Actor</span>
                <strong>{selected.actor}</strong>
              </div>
              <div className="detail-item">
                <span>Action</span>
                <strong className="mono">{titleCase(selected.action)}</strong>
              </div>
              <div className="detail-item">
                <span>Result</span>
                <ResultBadge result={selected.result} />
              </div>
              <div className="detail-item">
                <span>Resource type</span>
                <strong>{titleCase(selected.resourceType)}</strong>
              </div>
              <div className="detail-item">
                <span>Resource ID</span>
                <strong className="mono">{selected.resourceId}</strong>
              </div>
              <div className="detail-item">
                <span>Duration</span>
                <strong>{formatMs(selected.durationMs)}</strong>
              </div>
              <div className="detail-item">
                <span>Correlation ID</span>
                <span className="inline-value">
                  <span className="mono break-all">{selected.correlationId ?? '—'}</span>
                  {selected.correlationId && (
                    <CopyButton value={selected.correlationId} label="Copy correlation ID" />
                  )}
                </span>
              </div>
            </div>

            <div className="detail-block">
              <span className="detail-block-label">Details</span>
              <p>{selected.details ?? 'No additional details were recorded.'}</p>
            </div>
          </div>
        )}
      </Modal>
    </div>
  )
}
