import { useEffect, useState } from 'react'
import { api } from '../lib/api'
import type { ApiRoute, RouteInput } from '../lib/types'
import {
  Button,
  Drawer,
  ErrorBanner,
  Field,
  IconButton,
  Input,
  Select,
  Toggle,
} from './ui'

const HTTP_METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS']
const DIRECTIONS = ['REQUEST', 'RESPONSE']
const ACTIONS = ['SET', 'ADD', 'REMOVE']

interface HeaderRuleDraft {
  direction: string
  action: string
  headerName: string
  headerValue: string
}

interface RouteDraft {
  routeId: string
  name: string
  pathPattern: string
  targetBaseUrl: string
  targetPathPrefix: string
  requestsPerMinute: string
  responseTimeoutMs: string
  idempotencyEnabled: boolean
  active: boolean
  allowedMethods: string[]
  headerRules: HeaderRuleDraft[]
}

function createDraft(route: ApiRoute | null, organizationSlug: string): RouteDraft {
  if (route) {
    return {
      routeId: route.routeId,
      name: route.name,
      pathPattern: route.pathPattern,
      targetBaseUrl: route.targetBaseUrl,
      targetPathPrefix: route.targetPathPrefix,
      requestsPerMinute: route.requestsPerMinute?.toString() ?? '',
      responseTimeoutMs: route.responseTimeoutMs.toString(),
      idempotencyEnabled: route.idempotencyEnabled,
      active: route.active,
      allowedMethods: [...route.allowedMethods],
      headerRules: route.headerRules.map((rule) => ({
        direction: rule.direction.toUpperCase(),
        action: rule.action.toUpperCase(),
        headerName: rule.headerName,
        headerValue: rule.headerValue ?? '',
      })),
    }
  }

  return {
    routeId: '',
    name: '',
    pathPattern: organizationSlug ? `/${organizationSlug}/` : '/',
    targetBaseUrl: '',
    targetPathPrefix: '/',
    requestsPerMinute: '120',
    responseTimeoutMs: '3000',
    idempotencyEnabled: false,
    active: false,
    allowedMethods: ['GET'],
    headerRules: [],
  }
}

function validateDraft(
  draft: RouteDraft,
  organizationSlug: string,
  isEdit: boolean,
): string | null {
  const routeId = draft.routeId.trim()
  const name = draft.name.trim()
  const pathPattern = draft.pathPattern.trim()
  const targetBaseUrl = draft.targetBaseUrl.trim()
  const targetPathPrefix = draft.targetPathPrefix.trim()

  if (!routeId) return 'Route ID is required.'
  if (routeId.length > 100) return 'Route ID must be 100 characters or fewer.'
  if (!isEdit && !/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(routeId)) {
    return 'Route ID can contain letters, numbers, dots, underscores and hyphens only.'
  }

  if (!name) return 'Display name is required.'
  if (name.length > 200) return 'Display name must be 200 characters or fewer.'

  if (!pathPattern) return 'Path pattern is required.'
  if (pathPattern.length > 500) return 'Path pattern must be 500 characters or fewer.'
  if (organizationSlug && !pathPattern.startsWith(`/${organizationSlug}/`)) {
    return `Path pattern must start with /${organizationSlug}/.`
  }

  if (!targetBaseUrl) return 'Target base URL is required.'
  try {
    const url = new URL(targetBaseUrl)
    if (url.protocol !== 'http:' && url.protocol !== 'https:') {
      return 'Target base URL must use http or https.'
    }
  } catch {
    return 'Target base URL must be a valid http or https URL.'
  }

  if (!targetPathPrefix) return 'Target path prefix is required.'
  if (!targetPathPrefix.startsWith('/')) return 'Target path prefix must start with /.'

  const timeout = Number(draft.responseTimeoutMs)
  if (!Number.isInteger(timeout) || timeout < 1) {
    return 'Response timeout must be a whole number of milliseconds greater than zero.'
  }

  if (draft.requestsPerMinute.trim() !== '') {
    const rpm = Number(draft.requestsPerMinute)
    if (!Number.isInteger(rpm) || rpm < 1) {
      return 'Requests per minute must be a whole number greater than zero.'
    }
  }

  if (draft.allowedMethods.length === 0) {
    return 'Select at least one allowed HTTP method.'
  }

  for (const rule of draft.headerRules) {
    const headerName = rule.headerName.trim()
    if (!headerName) {
      if (rule.headerValue.trim()) {
        return 'Every header rule with a value needs a header name.'
      }
      continue
    }
    if (headerName.length > 200) return 'Header names must be 200 characters or fewer.'
    if (rule.headerValue.length > 2000) {
      return 'Header values must be 2000 characters or fewer.'
    }
  }

  return null
}

interface RouteEditorProps {
  open: boolean
  route: ApiRoute | null
  organizationSlug: string
  onClose: () => void
  onSaved: (route: ApiRoute, mode: 'create' | 'edit') => void
}

export function RouteEditor({
  open,
  route,
  organizationSlug,
  onClose,
  onSaved,
}: RouteEditorProps) {
  const [draft, setDraft] = useState<RouteDraft>(() => createDraft(route, organizationSlug))
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!open) return
    setDraft(createDraft(route, organizationSlug))
    setError(null)
  }, [open, route, organizationSlug])

  function patch(value: Partial<RouteDraft>) {
    setDraft((current) => ({ ...current, ...value }))
  }

  function toggleMethod(method: string) {
    setDraft((current) => ({
      ...current,
      allowedMethods: current.allowedMethods.includes(method)
        ? current.allowedMethods.filter((value) => value !== method)
        : [...current.allowedMethods, method],
    }))
  }

  function updateRule(index: number, value: Partial<HeaderRuleDraft>) {
    setDraft((current) => ({
      ...current,
      headerRules: current.headerRules.map((rule, ruleIndex) =>
        ruleIndex === index ? { ...rule, ...value } : rule,
      ),
    }))
  }

  function removeRule(index: number) {
    setDraft((current) => ({
      ...current,
      headerRules: current.headerRules.filter((_, ruleIndex) => ruleIndex !== index),
    }))
  }

  function addRule() {
    setDraft((current) => ({
      ...current,
      headerRules: [
        ...current.headerRules,
        { direction: 'REQUEST', action: 'SET', headerName: '', headerValue: '' },
      ],
    }))
  }

  async function handleSubmit() {
    const validationError = validateDraft(draft, organizationSlug, Boolean(route))
    if (validationError) {
      setError(validationError)
      return
    }

    const payload: RouteInput = {
      routeId: draft.routeId.trim(),
      name: draft.name.trim(),
      pathPattern: draft.pathPattern.trim(),
      targetBaseUrl: draft.targetBaseUrl.trim(),
      targetPathPrefix: draft.targetPathPrefix.trim(),
      requestsPerMinute:
        draft.requestsPerMinute.trim() === '' ? null : Number(draft.requestsPerMinute),
      responseTimeoutMs: Number(draft.responseTimeoutMs),
      idempotencyEnabled: draft.idempotencyEnabled,
      active: draft.active,
      allowedMethods: draft.allowedMethods,
      headerRules: draft.headerRules
        .filter((rule) => rule.headerName.trim())
        .map((rule) => ({
          direction: rule.direction.toUpperCase(),
          action: rule.action.toUpperCase(),
          headerName: rule.headerName.trim(),
          headerValue: rule.headerValue.trim() || null,
        })),
    }

    setSaving(true)
    setError(null)

    try {
      if (route) {
        const updated = await api.tenant.routes.update(route.id, payload)
        onSaved(updated, 'edit')
      } else {
        const created = await api.tenant.routes.create(payload)
        onSaved(created, 'create')
      }
    } catch (requestError) {
      setError(
        requestError instanceof Error ? requestError.message : 'Could not save the route.',
      )
    } finally {
      setSaving(false)
    }
  }

  return (
    <Drawer
      open={open}
      onClose={onClose}
      size="lg"
      title={route ? 'Edit API route' : 'New API route'}
      description={
        route
          ? 'Saving creates a new immutable configuration version for this route.'
          : 'Define how a tenant request is matched, limited and forwarded upstream.'
      }
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" form="route-form" loading={saving}>
            {route ? 'Save new version' : 'Create route'}
          </Button>
        </>
      }
    >
      <form
        id="route-form"
        onSubmit={(event) => {
          event.preventDefault()
          void handleSubmit()
        }}
      >
        {error && <ErrorBanner message={error} />}

        <section className="form-section">
          <div className="form-section-head">
            <h3>Route basics</h3>
            <p>Identify the route and the incoming request path it should capture.</p>
          </div>
          <div className="form-grid">
            <Field
              label="Route ID"
              required
              hint={route ? 'Route IDs are immutable after creation.' : 'Letters, numbers, dots, underscores and hyphens.'}
            >
              <Input
                className="mono"
                value={draft.routeId}
                disabled={Boolean(route)}
                onChange={(event) => patch({ routeId: event.target.value })}
                placeholder="orders-api"
                maxLength={100}
                autoFocus
              />
            </Field>
            <Field label="Display name" required>
              <Input
                value={draft.name}
                onChange={(event) => patch({ name: event.target.value })}
                placeholder="Orders API"
                maxLength={200}
              />
            </Field>
            <Field
              label="Incoming path pattern"
              required
              className="span-2"
              hint={
                organizationSlug
                  ? `Tenant routes must begin with /${organizationSlug}/`
                  : 'Must begin with the tenant prefix.'
              }
            >
              <Input
                className="mono"
                value={draft.pathPattern}
                onChange={(event) => patch({ pathPattern: event.target.value })}
                placeholder={organizationSlug ? `/${organizationSlug}/orders/**` : '/tenant/orders/**'}
                maxLength={500}
              />
            </Field>
            <div className="field span-2">
              <span className="field-label">
                Allowed HTTP methods <span className="field-required">*</span>
              </span>
              <div className="chip-select" role="group" aria-label="Allowed HTTP methods">
                {HTTP_METHODS.map((method) => {
                  const selected = draft.allowedMethods.includes(method)
                  return (
                    <button
                      key={method}
                      type="button"
                      className={`chip-option${selected ? ' selected' : ''}`}
                      aria-pressed={selected}
                      onClick={() => toggleMethod(method)}
                    >
                      {method}
                    </button>
                  )
                })}
              </div>
              <span className="field-hint">At least one method is required.</span>
            </div>
          </div>
        </section>

        <section className="form-section">
          <div className="form-section-head">
            <h3>Upstream target</h3>
            <p>Where the gateway forwards matching requests.</p>
          </div>
          <div className="form-grid">
            <Field
              label="Target base URL"
              required
              className="span-2"
              hint="HTTP or HTTPS origin of the upstream service."
            >
              <Input
                className="mono"
                value={draft.targetBaseUrl}
                onChange={(event) => patch({ targetBaseUrl: event.target.value })}
                placeholder="https://orders.internal.example.com"
                maxLength={1000}
              />
            </Field>
            <Field
              label="Target path prefix"
              required
              hint="Prepended to the forwarded path. Use / for the root."
            >
              <Input
                className="mono"
                value={draft.targetPathPrefix}
                onChange={(event) => patch({ targetPathPrefix: event.target.value })}
                placeholder="/v1"
                maxLength={500}
              />
            </Field>
            <Field label="Requests per minute" hint="Leave blank for no rate limit.">
              <Input
                type="number"
                min={1}
                value={draft.requestsPerMinute}
                onChange={(event) => patch({ requestsPerMinute: event.target.value })}
                placeholder="120"
              />
            </Field>
            <Field label="Response timeout (ms)" required hint="How long the gateway waits upstream.">
              <Input
                type="number"
                min={1}
                value={draft.responseTimeoutMs}
                onChange={(event) => patch({ responseTimeoutMs: event.target.value })}
                placeholder="3000"
              />
            </Field>
          </div>
        </section>

        <section className="form-section">
          <div className="form-section-head">
            <h3>Policies</h3>
            <p>Optional behaviour applied by the gateway at runtime.</p>
          </div>
          <div className="toggle-cards">
            <div className="toggle-card">
              <div>
                <div className="toggle-card-title">Idempotency</div>
                <p className="toggle-card-text">
                  De-duplicate retried requests using their idempotency key.
                </p>
              </div>
              <Toggle
                checked={draft.idempotencyEnabled}
                onChange={(value) => patch({ idempotencyEnabled: value })}
                label="Idempotency"
              />
            </div>
            <div className="toggle-card">
              <div>
                <div className="toggle-card-title">Activate immediately</div>
                <p className="toggle-card-text">
                  Inactive routes are stored but never served by the gateway.
                </p>
              </div>
              <Toggle
                checked={draft.active}
                onChange={(value) => patch({ active: value })}
                label="Active"
              />
            </div>
          </div>
        </section>

        <section className="form-section">
          <div className="form-section-head form-section-head-row">
            <div>
              <h3>Header rules</h3>
              <p>Add or remove headers on inbound requests and outbound responses.</p>
            </div>
            <Button size="sm" variant="secondary" icon="plus" onClick={addRule}>
              Add rule
            </Button>
          </div>

          {draft.headerRules.length === 0 ? (
            <div className="rule-empty">
              No header rules yet. Requests are forwarded without modification.
            </div>
          ) : (
            <div className="rule-list">
              {draft.headerRules.map((rule, index) => (
                <div className="rule-row" key={index}>
                  <Select
                    value={rule.direction}
                    aria-label={`Header rule ${index + 1} direction`}
                    onChange={(event) => updateRule(index, { direction: event.target.value })}
                  >
                    {DIRECTIONS.map((direction) => (
                      <option key={direction} value={direction}>
                        {direction === 'REQUEST' ? 'Request' : 'Response'}
                      </option>
                    ))}
                  </Select>
                  <Select
                    value={rule.action}
                    aria-label={`Header rule ${index + 1} action`}
                    onChange={(event) => updateRule(index, { action: event.target.value })}
                  >
                    {ACTIONS.map((action) => (
                      <option key={action} value={action}>
                        {action}
                      </option>
                    ))}
                  </Select>
                  <Input
                    className="mono"
                    value={rule.headerName}
                    aria-label={`Header rule ${index + 1} name`}
                    placeholder="X-Request-Id"
                    maxLength={200}
                    onChange={(event) => updateRule(index, { headerName: event.target.value })}
                  />
                  <Input
                    className="mono"
                    value={rule.headerValue}
                    aria-label={`Header rule ${index + 1} value`}
                    placeholder="Value (optional)"
                    maxLength={2000}
                    onChange={(event) => updateRule(index, { headerValue: event.target.value })}
                  />
                  <IconButton
                    label="Remove header rule"
                    icon="trash"
                    tone="danger"
                    onClick={() => removeRule(index)}
                  />
                </div>
              ))}
            </div>
          )}
        </section>
      </form>
    </Drawer>
  )
}
