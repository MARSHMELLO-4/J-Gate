import { useEffect, useState } from 'react'
import { api } from '../lib/api'
import { formatDateTime } from '../lib/format'
import { useAsync } from '../lib/hooks'
import { navigate } from '../lib/router'
import type { Organization, OrganizationStatus, TenantAdmin } from '../lib/types'
import { OrganizationEditor } from '../components/OrganizationEditor'
import { Icon } from '../components/Icon'
import {
  ActionsMenu,
  Badge,
  Button,
  Card,
  CardHeader,
  ConfirmDialog,
  CopyButton,
  EmptyState,
  ErrorBanner,
  Field,
  Input,
  Modal,
  StatusBadge,
  Toggle,
} from '../components/ui'
import { useToast } from '../lib/toast'

function TenantAdminEditor({
  open,
  organizationId,
  admin,
  onClose,
  onSaved,
}: {
  open: boolean
  organizationId: number
  admin: TenantAdmin | null
  onClose: () => void
  onSaved: (admin: TenantAdmin, mode: 'create' | 'edit') => void
}) {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [enabled, setEnabled] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!open) return
    setUsername(admin?.username ?? '')
    setPassword('')
    setEnabled(admin?.enabled ?? true)
    setError(null)
  }, [open, admin])

  async function handleSubmit() {
    const trimmedUsername = username.trim()

    if (!trimmedUsername) {
      setError('Username is required.')
      return
    }
    if (trimmedUsername.length > 100) {
      setError('Username must be 100 characters or fewer.')
      return
    }
    if (password.length < 8 || password.length > 100) {
      setError('Password must be between 8 and 100 characters.')
      return
    }

    setSaving(true)
    setError(null)
    try {
      if (admin) {
        const updated = await api.organizations.admin.update(organizationId, {
          username: trimmedUsername,
          password,
          enabled,
        })
        onSaved(updated, 'edit')
      } else {
        const created = await api.organizations.admin.create(organizationId, {
          username: trimmedUsername,
          password,
          enabled,
        })
        onSaved(created, 'create')
      }
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'Could not save the tenant administrator.',
      )
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={admin ? 'Update tenant administrator' : 'Create tenant administrator'}
      description={
        admin
          ? 'Set a new password and choose whether this administrator can sign in.'
          : 'Each organization can have a single administrator account.'
      }
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" form="tenant-admin-form" loading={saving}>
            {admin ? 'Save administrator' : 'Create administrator'}
          </Button>
        </>
      }
    >
      <form
        id="tenant-admin-form"
        onSubmit={(event) => {
          event.preventDefault()
          void handleSubmit()
        }}
      >
        {error && <ErrorBanner message={error} />}

        <div className="form-grid form-grid-single">
          <Field label="Username" required hint="Must be unique across the platform.">
            <Input
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              placeholder="acme-admin"
              autoComplete="off"
              maxLength={100}
              autoFocus
            />
          </Field>

          <Field
            label={admin ? 'New password' : 'Password'}
            required
            hint="At least 8 characters. The password is hashed before storage."
          >
            <Input
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="••••••••"
              autoComplete="new-password"
              maxLength={100}
            />
          </Field>

          <div className="toggle-card">
            <div>
              <div className="toggle-card-title">Account enabled</div>
              <p className="toggle-card-text">
                Disabled administrators cannot obtain a token even with valid credentials.
              </p>
            </div>
            <Toggle checked={enabled} onChange={setEnabled} label="Enabled" />
          </div>
        </div>
      </form>
    </Modal>
  )
}

export default function OrganizationDetail({ id }: { id: string }) {
  const toast = useToast()
  const numericId = Number(id)
  const validId = Number.isFinite(numericId) && numericId > 0

  const organization = useAsync(
    () =>
      validId
        ? api.organizations.get(numericId)
        : Promise.reject(new Error('Invalid organization identifier.')),
    [numericId, validId],
  )
  const admin = useAsync(
    () => (validId ? api.organizations.admin.get(numericId) : Promise.resolve(null)),
    [numericId, validId],
  )

  const [editorOpen, setEditorOpen] = useState(false)
  const [adminEditor, setAdminEditor] = useState<{ open: boolean; admin: TenantAdmin | null }>({
    open: false,
    admin: null,
  })
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [deleteAdminOpen, setDeleteAdminOpen] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [deletingAdmin, setDeletingAdmin] = useState(false)
  const [busyStatus, setBusyStatus] = useState(false)

  const data = organization.data

  async function changeStatus(next: OrganizationStatus) {
    if (!data) return
    setBusyStatus(true)
    try {
      await api.organizations.setStatus(data.id, next)
      toast.success(`Organization status changed to ${next.toLowerCase()}`)
      organization.reload()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not change status')
    } finally {
      setBusyStatus(false)
    }
  }

  async function deleteOrganization() {
    if (!data) return
    setDeleting(true)
    try {
      await api.organizations.remove(data.id)
      toast.success(`${data.name} was deleted`)
      navigate('/organizations')
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not delete organization')
    } finally {
      setDeleting(false)
    }
  }

  async function deleteAdmin() {
    if (!data) return
    setDeletingAdmin(true)
    try {
      await api.organizations.admin.remove(data.id)
      toast.success('Tenant administrator removed')
      setDeleteAdminOpen(false)
      admin.reload()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not remove administrator')
    } finally {
      setDeletingAdmin(false)
    }
  }

  function handleOrganizationSaved(next: Organization, mode: 'create' | 'edit') {
    setEditorOpen(false)
    toast.success(mode === 'edit' ? 'Organization updated' : 'Organization created')
    organization.reload()
    if (mode === 'create') navigate(`/organizations/${next.id}`)
  }

  if (organization.error) {
    return (
      <div>
        <button type="button" className="back-link" onClick={() => navigate('/organizations')}>
          <Icon name="arrow-left" size={15} />
          Back to organizations
        </button>
        <ErrorBanner message={organization.error} onRetry={organization.reload} />
      </div>
    )
  }

  if (!data) {
    return (
      <div>
        <button type="button" className="back-link" onClick={() => navigate('/organizations')}>
          <Icon name="arrow-left" size={15} />
          Back to organizations
        </button>
        <div className="detail-hero detail-hero-loading">
          <span className="skeleton skeleton-avatar-lg" />
          <div className="detail-hero-copy">
            <span className="skeleton skeleton-title" />
            <span className="skeleton skeleton-line" />
          </div>
        </div>
        <div className="detail-layout">
          <div className="detail-main">
            <Card>
              <div className="card-pad">
                <span className="skeleton skeleton-line" />
                <span className="skeleton skeleton-line" />
                <span className="skeleton skeleton-line" />
              </div>
            </Card>
          </div>
          <div className="detail-side">
            <Card>
              <div className="card-pad">
                <span className="skeleton skeleton-line" />
              </div>
            </Card>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div>
      <button type="button" className="back-link" onClick={() => navigate('/organizations')}>
        <Icon name="arrow-left" size={15} />
        Back to organizations
      </button>

      <div className="detail-hero">
        <span className="avatar avatar-xl">{data.name.charAt(0).toUpperCase()}</span>
        <div className="detail-hero-copy">
          <div className="detail-hero-title">
            <h1>{data.name}</h1>
            <StatusBadge status={data.status} />
          </div>
          <div className="detail-hero-meta">
            <span className="mono">/{data.slug}</span>
            <span className="dot-separator" />
            <span>Organization #{data.id}</span>
            <span className="dot-separator" />
            <span>Created {formatDateTime(data.createdAt)}</span>
          </div>
        </div>
        <div className="detail-hero-actions">
          <Button variant="secondary" icon="edit" onClick={() => setEditorOpen(true)}>
            Edit
          </Button>
          <ActionsMenu
            items={[
              {
                label: 'Activate organization',
                icon: 'check-circle',
                disabled: busyStatus || data.status === 'ACTIVE',
                onSelect: () => void changeStatus('ACTIVE'),
              },
              {
                label: 'Suspend organization',
                icon: 'power',
                disabled: busyStatus || data.status === 'SUSPENDED',
                onSelect: () => void changeStatus('SUSPENDED'),
              },
              {
                label: 'Mark as pending',
                icon: 'clock',
                disabled: busyStatus || data.status === 'PENDING',
                onSelect: () => void changeStatus('PENDING'),
              },
              {
                label: 'Delete organization',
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
              title="Tenant administrator"
              description="The single management account that can sign in to this tenant workspace."
              actions={
                admin.data ? (
                  <Button
                    size="sm"
                    variant="secondary"
                    icon="edit"
                    onClick={() => setAdminEditor({ open: true, admin: admin.data })}
                  >
                    Edit admin
                  </Button>
                ) : undefined
              }
            />
            {admin.error ? (
              <div className="card-pad">
                <ErrorBanner message={admin.error} onRetry={admin.reload} />
              </div>
            ) : admin.loading && !admin.data ? (
              <div className="card-pad">
                <span className="skeleton skeleton-line" />
              </div>
            ) : admin.data ? (
              <div className="admin-card">
                <div className="cell-identity">
                  <span className="avatar">{admin.data.username.charAt(0).toUpperCase()}</span>
                  <div className="cell-stack">
                    <span className="cell-name">{admin.data.username}</span>
                    <span className="cell-sub">Administrator #{admin.data.id}</span>
                  </div>
                </div>
                <div className="admin-card-side">
                  <Badge tone={admin.data.enabled ? 'success' : 'neutral'} dot>
                    {admin.data.enabled ? 'Enabled' : 'Disabled'}
                  </Badge>
                  <ActionsMenu
                    items={[
                      {
                        label: 'Update administrator',
                        icon: 'edit',
                        onSelect: () => setAdminEditor({ open: true, admin: admin.data }),
                      },
                      {
                        label: 'Remove administrator',
                        icon: 'trash',
                        danger: true,
                        divider: true,
                        onSelect: () => setDeleteAdminOpen(true),
                      },
                    ]}
                  />
                </div>
              </div>
            ) : (
              <EmptyState
                icon="users"
                title="No administrator yet"
                description="Create an account so this tenant can manage its own API routes."
                action={
                  <Button
                    icon="plus"
                    onClick={() => setAdminEditor({ open: true, admin: null })}
                  >
                    Create administrator
                  </Button>
                }
              />
            )}
          </Card>

          <Card>
            <CardHeader
              title="Organization profile"
              description="Platform-managed identity for this tenant workspace."
            />
            <div className="detail-grid">
              <div className="detail-item">
                <span>Organization ID</span>
                <strong className="mono">#{data.id}</strong>
              </div>
              <div className="detail-item">
                <span>Slug</span>
                <strong className="mono">/{data.slug}</strong>
              </div>
              <div className="detail-item">
                <span>Status</span>
                <StatusBadge status={data.status} />
              </div>
              <div className="detail-item">
                <span>Created</span>
                <strong>{formatDateTime(data.createdAt)}</strong>
              </div>
              <div className="detail-item">
                <span>Last updated</span>
                <strong>{formatDateTime(data.updatedAt)}</strong>
              </div>
              <div className="detail-item">
                <span>Administrator</span>
                <strong>{admin.data ? admin.data.username : 'Not provisioned'}</strong>
              </div>
            </div>
          </Card>
        </div>

        <aside className="detail-side">
          <Card>
            <CardHeader title="Route prefix" description="Tenant routes must start with this prefix." />
            <div className="card-pad">
              <div className="prefix-box">
                <span className="mono">/{data.slug}/</span>
                <CopyButton value={`/${data.slug}/`} label="Copy route prefix" />
              </div>
              <p className="small-text">
                Example: <code className="mono">/{data.slug}/orders/**</code>
              </p>
            </div>
          </Card>

          <Card>
            <CardHeader title="Access status" description="Suspending a tenant blocks its JWT access immediately." />
            <div className="card-pad stack-gap">
              <div className="status-line">
                <StatusBadge status={data.status} />
                <span className="small-text">
                  {data.status === 'ACTIVE'
                    ? 'The tenant can sign in and serve routes.'
                    : data.status === 'PENDING'
                      ? 'The tenant cannot sign in until activated.'
                      : 'The tenant is currently blocked.'}
                </span>
              </div>
              <div className="button-row">
                <Button
                  size="sm"
                  variant={data.status === 'ACTIVE' ? 'secondary' : 'primary'}
                  loading={busyStatus}
                  disabled={data.status === 'ACTIVE'}
                  onClick={() => void changeStatus('ACTIVE')}
                >
                  Activate
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  loading={busyStatus}
                  disabled={data.status === 'SUSPENDED'}
                  onClick={() => void changeStatus('SUSPENDED')}
                >
                  Suspend
                </Button>
              </div>
            </div>
          </Card>

          <Card className="danger-card">
            <CardHeader title="Danger zone" description="Soft-delete this workspace and revoke access." />
            <div className="card-pad">
              <Button variant="danger" icon="trash" onClick={() => setDeleteOpen(true)}>
                Delete organization
              </Button>
            </div>
          </Card>
        </aside>
      </div>

      <OrganizationEditor
        open={editorOpen}
        organization={data}
        onClose={() => setEditorOpen(false)}
        onSaved={handleOrganizationSaved}
      />

      <TenantAdminEditor
        open={adminEditor.open}
        organizationId={data.id}
        admin={adminEditor.admin}
        onClose={() => setAdminEditor({ open: false, admin: null })}
        onSaved={(_, mode) => {
          setAdminEditor({ open: false, admin: null })
          toast.success(
            mode === 'create' ? 'Administrator created' : 'Administrator updated',
          )
          admin.reload()
        }}
      />

      <ConfirmDialog
        open={deleteOpen}
        title="Delete organization"
        message={
          <>
            <strong>{data.name}</strong> will be soft-deleted. Its administrator will lose access
            immediately and the tenant will disappear from the platform list.
          </>
        }
        confirmLabel="Delete organization"
        loading={deleting}
        onConfirm={() => void deleteOrganization()}
        onClose={() => setDeleteOpen(false)}
      />

      <ConfirmDialog
        open={deleteAdminOpen}
        title="Remove administrator"
        message={
          <>
            Remove <strong>{admin.data?.username}</strong> from <strong>{data.name}</strong>? The
            tenant will not be able to sign in until a new administrator is created.
          </>
        }
        confirmLabel="Remove administrator"
        loading={deletingAdmin}
        onConfirm={() => void deleteAdmin()}
        onClose={() => setDeleteAdminOpen(false)}
      />
    </div>
  )
}
