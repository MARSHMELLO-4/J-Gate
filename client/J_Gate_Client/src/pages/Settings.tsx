import { useEffect, useState } from 'react'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import { formatDateTime, organizationStatusLabel, roleLabel, titleCase } from '../lib/format'
import { useAsync } from '../lib/hooks'
import { navigate } from '../lib/router'
import { Icon } from '../components/Icon'
import {
  Badge,
  Button,
  Card,
  CardHeader,
  CopyButton,
  ErrorBanner,
  Field,
  Input,
  PageHeader,
  StatusBadge,
} from '../components/ui'
import { useToast } from '../lib/toast'

export default function Settings() {
  const { session, logout } = useAuth()
  const toast = useToast()
  const organization = useAsync(api.tenant.organization, [])

  const [name, setName] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (organization.data) setName(organization.data.name)
  }, [organization.data])

  if (!session) return null

  const data = organization.data

  async function saveName() {
    const trimmed = name.trim()
    if (!trimmed) {
      setError('Organization name is required.')
      return
    }
    if (trimmed.length > 150) {
      setError('Organization name must be 150 characters or fewer.')
      return
    }
    if (data && trimmed === data.name) {
      toast.push('No changes to save.')
      return
    }

    setSaving(true)
    setError(null)
    try {
      await api.tenant.updateOrganization(trimmed)
      toast.success('Organization name updated')
      organization.reload()
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'Could not update the organization.',
      )
    } finally {
      setSaving(false)
    }
  }

  function signOut() {
    logout()
    navigate('/login', { replace: true })
  }

  const docsUrl =
    (import.meta.env.VITE_DOCS_URL as string | undefined) ??
    'http://localhost:8081/swagger-ui.html'

  return (
    <div>
      <PageHeader
        title="Workspace settings"
        description="Manage your organization profile and review the active management session."
      />

      {organization.error && (
        <ErrorBanner message={organization.error} onRetry={organization.reload} />
      )}

      <div className="settings-layout">
        <div className="settings-main">
          <Card>
            <CardHeader
              title="Organization profile"
              description="The display name is visible to platform administrators and in this console."
            />
            <div className="card-pad">
              {data ? (
                <form
                  className="settings-form"
                  onSubmit={(event) => {
                    event.preventDefault()
                    void saveName()
                  }}
                >
                  {error && <ErrorBanner message={error} />}
                  <Field
                    label="Organization name"
                    required
                    hint="Renaming does not change the tenant slug or route prefixes."
                  >
                    <Input
                      value={name}
                      onChange={(event) => setName(event.target.value)}
                      maxLength={150}
                    />
                  </Field>

                  <div className="settings-form-foot">
                    <span className="small-text">
                      Last updated {formatDateTime(data.updatedAt)}
                    </span>
                    <Button type="submit" loading={saving}>
                      Save changes
                    </Button>
                  </div>
                </form>
              ) : (
                <div className="stack-gap">
                  <span className="skeleton skeleton-line" />
                  <span className="skeleton skeleton-line" />
                </div>
              )}
            </div>
          </Card>

          <Card>
            <CardHeader
              title="Workspace details"
              description="Platform-managed fields. Contact a platform administrator to change the slug."
            />
            {data ? (
              <div className="detail-grid">
                <div className="detail-item">
                  <span>Organization ID</span>
                  <strong className="mono">#{data.id}</strong>
                </div>
                <div className="detail-item">
                  <span>Tenant slug</span>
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
                  <span>Account state</span>
                  <Badge tone={data.status === 'ACTIVE' ? 'success' : 'warning'} dot>
                    {organizationStatusLabel(data.status)}
                  </Badge>
                </div>
              </div>
            ) : (
              <div className="card-pad">
                <span className="skeleton skeleton-line" />
              </div>
            )}
          </Card>

          <Card>
            <CardHeader
              title="API access"
              description="How this console authenticates against the management API."
            />
            <div className="card-pad stack-gap">
              <div className="info-tile">
                <span className="info-tile-icon">
                  <Icon name="key" size={18} />
                </span>
                <div>
                  <strong>Bearer token authentication</strong>
                  <p>
                    Each request attaches the JWT returned at sign-in. Tokens are scoped to your
                    role and organization and expire automatically.
                  </p>
                </div>
              </div>
              <div className="detail-grid">
                <div className="detail-item">
                  <span>Token type</span>
                  <strong>Bearer</strong>
                </div>
                <div className="detail-item">
                  <span>Session expires</span>
                  <strong>{formatDateTime(new Date(session.expiresAt).toISOString())}</strong>
                </div>
              </div>
              <div>
                <a className="btn btn-secondary btn-sm" href={docsUrl} target="_blank" rel="noreferrer">
                  <Icon name="code" size={15} />
                  Browse API documentation
                  <Icon name="external" size={13} />
                </a>
              </div>
            </div>
          </Card>
        </div>

        <aside className="settings-side">
          <Card>
            <CardHeader title="Active session" description="Signed-in management account." />
            <div className="card-pad">
              <div className="session-identity">
                <span className="avatar avatar-lg">
                  {session.username.charAt(0).toUpperCase()}
                </span>
                <div>
                  <div className="workspace-name">{session.username}</div>
                  <div className="small-text">{roleLabel(session.role)}</div>
                </div>
              </div>
              <div className="detail-grid detail-grid-single session-facts">
                <div className="detail-item">
                  <span>Role</span>
                  <strong>{titleCase(session.role)}</strong>
                </div>
                <div className="detail-item">
                  <span>Organization</span>
                  <strong>
                    {session.organizationId ? `#${session.organizationId}` : 'Platform scope'}
                  </strong>
                </div>
                <div className="detail-item">
                  <span>Signed in as</span>
                  <strong>{session.username}</strong>
                </div>
              </div>
              <Button variant="secondary" icon="logout" className="full-width" onClick={signOut}>
                Sign out
              </Button>
            </div>
          </Card>

          {data && (
            <Card>
              <CardHeader title="Route prefix" description="All tenant routes begin with this path." />
              <div className="card-pad">
                <div className="prefix-box">
                  <span className="mono">/{data.slug}/</span>
                  <CopyButton value={`/${data.slug}/`} label="Copy route prefix" />
                </div>
                <p className="small-text">
                  Route paths are validated against this prefix when you create or update a route.
                </p>
              </div>
            </Card>
          )}

          <Card>
            <CardHeader title="Need a change?" description="Some fields are owned by the platform." />
            <div className="card-pad">
              <p className="small-text">
                Tenant slugs, access status and administrator accounts are managed by platform
                administrators. Ask your platform owner to make those changes.
              </p>
            </div>
          </Card>
        </aside>
      </div>
    </div>
  )
}
