import type {
  ApiRoute,
  AuditRecord,
  HealthResponse,
  LoginResponse,
  Organization,
  OrganizationInput,
  OrganizationStatus,
  RouteInput,
  RouteVersion,
  TenantAdmin,
  TenantAdminInput,
} from './types'
import { clearSession, currentToken } from './session'

const baseUrl = (
  (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? ''
).replace(/\/+$/, '')

export class ApiError extends Error {
  readonly status: number

  constructor(status: number, message: string) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

interface RequestOptions {
  allow404?: boolean
}

interface ErrorBody {
  message?: string
  error?: string
  errors?: Record<string, string>
}

async function extractErrorMessage(response: Response): Promise<string> {
  try {
    const body = (await response.json()) as ErrorBody
    const fieldError = body.errors ? Object.values(body.errors)[0] : undefined
    if (fieldError) return fieldError

    const message = body.message?.trim()
    if (message) return message

    switch (response.status) {
      case 400:
        return 'The request could not be processed. Check the highlighted fields.'
      case 401:
        return 'Your session is invalid or has expired. Please sign in again.'
      case 403:
        return 'You do not have permission to perform this action.'
      case 404:
        return 'The requested resource was not found.'
      case 409:
        return 'This conflicts with an existing record. Please review the values.'
      default:
        break
    }

    return body.error?.trim() || response.statusText || `Request failed (${response.status})`
  } catch {
    return response.statusText || `Request failed (${response.status})`
  }
}

async function request<T>(
  path: string,
  init: RequestInit = {},
  options: RequestOptions = {},
): Promise<T> {
  const headers = new Headers(init.headers)

  if (init.body !== undefined && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json')
  }

  const token = currentToken()
  if (token) headers.set('Authorization', `Bearer ${token}`)

  let response: Response
  try {
    response = await fetch(`${baseUrl}${path}`, { ...init, headers })
  } catch {
    throw new ApiError(
      0,
      'Cannot reach the API. Make sure api-management-service is running on http://localhost:8081.',
    )
  }

  if (response.status === 401 && path !== '/api/auth/login') {
    clearSession()
    window.dispatchEvent(new Event('jgate:unauthorized'))
  }

  if (!response.ok) {
    if (options.allow404 && response.status === 404) {
      return null as T
    }
    throw new ApiError(response.status, await extractErrorMessage(response))
  }

  if (response.status === 204) return undefined as T

  const text = await response.text()
  return (text ? JSON.parse(text) : undefined) as T
}

function body(value: unknown): string {
  return JSON.stringify(value)
}

export const api = {
  login: (username: string, password: string) =>
    request<LoginResponse>('/api/auth/login', {
      method: 'POST',
      body: body({ username, password }),
    }),

  health: () => request<HealthResponse>('/health'),

  organizations: {
    list: () => request<Organization[]>('/api/platform/organizations'),

    get: (id: number | string) =>
      request<Organization>(`/api/platform/organizations/${id}`),

    create: (input: OrganizationInput) =>
      request<Organization>('/api/platform/organizations', {
        method: 'POST',
        body: body(input),
      }),

    update: (id: number, input: OrganizationInput) =>
      request<Organization>(`/api/platform/organizations/${id}`, {
        method: 'PUT',
        body: body(input),
      }),

    setStatus: (id: number, status: OrganizationStatus) =>
      request<Organization>(`/api/platform/organizations/${id}/status`, {
        method: 'PATCH',
        body: body({ status }),
      }),

    remove: (id: number) =>
      request<void>(`/api/platform/organizations/${id}`, { method: 'DELETE' }),

    admin: {
      get: (organizationId: number | string) =>
        request<TenantAdmin | null>(
          `/api/platform/organizations/${organizationId}/tenant-admin`,
          {},
          { allow404: true },
        ),

      create: (organizationId: number, input: TenantAdminInput) =>
        request<TenantAdmin>(
          `/api/platform/organizations/${organizationId}/tenant-admin`,
          { method: 'POST', body: body(input) },
        ),

      update: (organizationId: number, input: TenantAdminInput) =>
        request<TenantAdmin>(
          `/api/platform/organizations/${organizationId}/tenant-admin`,
          { method: 'PUT', body: body(input) },
        ),

      remove: (organizationId: number) =>
        request<void>(
          `/api/platform/organizations/${organizationId}/tenant-admin`,
          { method: 'DELETE' },
        ),
    },
  },

  tenant: {
    organization: () => request<Organization>('/api/tenant/organization'),

    updateOrganization: (name: string) =>
      request<Organization>('/api/tenant/organization', {
        method: 'POST',
        body: body({ name }),
      }),

    routes: {
      list: () => request<ApiRoute[]>('/api/tenant/routes'),

      get: (id: number | string) => request<ApiRoute>(`/api/tenant/routes/${id}`),

      create: (input: RouteInput) =>
        request<ApiRoute>('/api/tenant/routes', {
          method: 'POST',
          body: body(input),
        }),

      update: (id: number, input: RouteInput) =>
        request<ApiRoute>(`/api/tenant/routes/${id}`, {
          method: 'PUT',
          body: body(input),
        }),

      setStatus: (id: number, active: boolean) =>
        request<ApiRoute>(`/api/tenant/routes/${id}/status`, {
          method: 'PATCH',
          body: body({ active }),
        }),

      remove: (id: number) =>
        request<void>(`/api/tenant/routes/${id}`, { method: 'DELETE' }),

      versions: (routeId: string) =>
        request<RouteVersion[]>(
          `/api/tenant/route-version/${encodeURIComponent(routeId)}`,
        ),
    },

    audits: () => request<AuditRecord[]>('/api/tenant/audit-records'),
  },

  gateway: {
    routes: () => request<ApiRoute[]>('/api/gateway/routes'),
  },
}
