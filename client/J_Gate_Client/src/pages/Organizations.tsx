import { useEffect, useMemo, useState } from 'react'
import { api } from '../lib/api'
import { formatDate } from '../lib/format'
import { useAsync } from '../lib/hooks'
import { navigate, useLocation } from '../lib/router'
import type { Organization, OrganizationStatus } from '../lib/types'
import { OrganizationEditor } from '../components/OrganizationEditor'
import { Icon } from '../components/Icon'
import {
  ActionsMenu,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  ErrorBanner,
  IconButton,
  PageHeader,
  SearchInput,
  Segmented,
  StatusBadge,
  TableSkeletonRows,
} from '../components/ui'
import { useToast } from '../lib/toast'

type StatusFilter = 'ALL' | 'ACTIVE' | 'PENDING' | 'SUSPENDED'

function isStatusFilter(value: string | null): value is StatusFilter {
  return value === 'ALL' || value === 'ACTIVE' || value === 'PENDING' || value === 'SUSPENDED'
}

export default function Organizations() {
  const location = useLocation()
  const toast = useToast()
  const organizations = useAsync(api.organizations.list, [])

  const [search, setSearch] = useState('')
  const [status, setStatus] = useState<StatusFilter>(() => {
    const requested = location.query.get('status')?.toUpperCase() ?? null
    return isStatusFilter(requested) ? requested : 'ALL'
  })
  const [editor, setEditor] = useState<{ open: boolean; organization: Organization | null }>({
    open: false,
    organization: null,
  })
  const [deleteTarget, setDeleteTarget] = useState<Organization | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [busyId, setBusyId] = useState<number | null>(null)

  useEffect(() => {
    if (location.query.get('new') === '1') {
      setEditor({ open: true, organization: null })
      navigate('/organizations', { replace: true })
    }
  }, [location])

  const list = useMemo(() => organizations.data ?? [], [organizations.data])

  const counts = useMemo(
    () => ({
      ALL: list.length,
      ACTIVE: list.filter((organization) => organization.status === 'ACTIVE').length,
      PENDING: list.filter((organization) => organization.status === 'PENDING').length,
      SUSPENDED: list.filter((organization) => organization.status === 'SUSPENDED').length,
    }),
    [list],
  )

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase()
    return list.filter((organization) => {
      const matchesStatus = status === 'ALL' || organization.status === status
      const matchesSearch =
        !query ||
        organization.name.toLowerCase().includes(query) ||
        organization.slug.toLowerCase().includes(query)
      return matchesStatus && matchesSearch
    })
  }, [list, search, status])

  const loading = organizations.loading && !organizations.data

  async function changeStatus(organization: Organization, next: OrganizationStatus) {
    setBusyId(organization.id)
    try {
      await api.organizations.setStatus(organization.id, next)
      toast.success(`${organization.name} is now ${next.toLowerCase()}`)
      organizations.reload()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not change status')
    } finally {
      setBusyId(null)
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return
    setDeleting(true)
    try {
      await api.organizations.remove(deleteTarget.id)
      toast.success(`${deleteTarget.name} was deleted`)
      setDeleteTarget(null)
      organizations.reload()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not delete organization')
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div>
      <PageHeader
        title="Organizations"
        description="Provision tenant workspaces, control access and manage their administrators."
        actions={
          <>
            <IconButton
              label="Refresh organizations"
              icon="refresh"
              tone="secondary"
              onClick={organizations.reload}
              className={organizations.loading ? 'spin' : undefined}
            />
            <Button
              icon="plus"
              onClick={() => setEditor({ open: true, organization: null })}
            >
              New organization
            </Button>
          </>
        }
      />

      {organizations.error && (
        <ErrorBanner message={organizations.error} onRetry={organizations.reload} />
      )}

      <Card className="table-card">
        <div className="toolbar">
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder="Search name or slug…"
          />
          <Segmented
            value={status}
            onChange={setStatus}
            options={[
              { value: 'ALL', label: 'All', count: counts.ALL },
              { value: 'ACTIVE', label: 'Active', count: counts.ACTIVE },
              { value: 'PENDING', label: 'Pending', count: counts.PENDING },
              { value: 'SUSPENDED', label: 'Suspended', count: counts.SUSPENDED },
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
                <th>Organization</th>
                <th>Tenant slug</th>
                <th>Status</th>
                <th>Created</th>
                <th>Updated</th>
                <th className="th-actions" aria-label="Actions" />
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <TableSkeletonRows rows={6} columns={6} />
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={6}>
                    <EmptyState
                      icon={list.length === 0 ? 'building' : 'search'}
                      title={list.length === 0 ? 'No organizations yet' : 'No matching organizations'}
                      description={
                        list.length === 0
                          ? 'Create the first tenant workspace to start onboarding customers.'
                          : 'Try a different search term or status filter.'
                      }
                      action={
                        list.length === 0 ? (
                          <Button
                            icon="plus"
                            onClick={() => setEditor({ open: true, organization: null })}
                          >
                            New organization
                          </Button>
                        ) : undefined
                      }
                    />
                  </td>
                </tr>
              ) : (
                filtered.map((organization) => (
                  <tr
                    key={organization.id}
                    className="table-row-clickable"
                    onClick={() => navigate(`/organizations/${organization.id}`)}
                  >
                    <td>
                      <div className="cell-identity">
                        <span className="avatar">
                          {organization.name.charAt(0).toUpperCase()}
                        </span>
                        <div className="cell-stack">
                          <span className="cell-name">{organization.name}</span>
                          <span className="cell-sub">ID #{organization.id}</span>
                        </div>
                      </div>
                    </td>
                    <td>
                      <span className="mono cell-path">/{organization.slug}</span>
                    </td>
                    <td>
                      <StatusBadge status={organization.status} />
                    </td>
                    <td className="cell-muted">{formatDate(organization.createdAt)}</td>
                    <td className="cell-muted">{formatDate(organization.updatedAt)}</td>
                    <td className="td-actions" onClick={(event) => event.stopPropagation()}>
                      <ActionsMenu
                        items={[
                          {
                            label: 'View details',
                            icon: 'external',
                            onSelect: () => navigate(`/organizations/${organization.id}`),
                          },
                          {
                            label: 'Edit organization',
                            icon: 'edit',
                            onSelect: () => setEditor({ open: true, organization }),
                          },
                          {
                            label: 'Activate',
                            icon: 'check-circle',
                            divider: true,
                            disabled:
                              busyId === organization.id || organization.status === 'ACTIVE',
                            onSelect: () => void changeStatus(organization, 'ACTIVE'),
                          },
                          {
                            label: 'Suspend',
                            icon: 'power',
                            disabled:
                              busyId === organization.id || organization.status === 'SUSPENDED',
                            onSelect: () => void changeStatus(organization, 'SUSPENDED'),
                          },
                          {
                            label: 'Mark as pending',
                            icon: 'clock',
                            disabled:
                              busyId === organization.id || organization.status === 'PENDING',
                            onSelect: () => void changeStatus(organization, 'PENDING'),
                          },
                          {
                            label: 'Delete organization',
                            icon: 'trash',
                            danger: true,
                            divider: true,
                            disabled: busyId === organization.id,
                            onSelect: () => setDeleteTarget(organization),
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

      <OrganizationEditor
        open={editor.open}
        organization={editor.organization}
        onClose={() => setEditor({ open: false, organization: null })}
        onSaved={(_, mode) => {
          setEditor({ open: false, organization: null })
          toast.success(
            mode === 'create' ? 'Organization created successfully' : 'Organization updated',
          )
          organizations.reload()
        }}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete organization"
        message={
          <>
            <strong>{deleteTarget?.name}</strong> will be soft-deleted and removed from the
            platform list. Its tenant administrator will no longer be able to sign in.
          </>
        }
        confirmLabel="Delete organization"
        loading={deleting}
        onConfirm={() => void confirmDelete()}
        onClose={() => setDeleteTarget(null)}
      />

      <div className="page-foot-note">
        <Icon name="info" size={14} />
        Deleted organizations are hidden from this list but retained in the audit trail.
      </div>
    </div>
  )
}
