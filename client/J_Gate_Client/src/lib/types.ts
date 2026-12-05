export type Role = 'PLATFORM_ADMIN' | 'TENANT_ADMIN' | 'GATEWAY_SERVICE'

export type OrganizationStatus = 'PENDING' | 'ACTIVE' | 'SUSPENDED' | 'DELETED'

export interface LoginResponse {
  token: string
  tokenType: string
  expiresInSeconds: number
  role: Role
  organisationId: number | null
}

export interface HealthResponse {
  serviceName: string
  serviceDescription: string
  serviceStatus: string
}

export interface Organization {
  id: number
  name: string
  slug: string
  status: OrganizationStatus
  createdAt: string
  updatedAt: string
}

export interface OrganizationInput {
  name: string
  slug: string
}

export interface TenantAdmin {
  id: number
  organizationId: number
  username: string
  enabled: boolean
}

export interface TenantAdminInput {
  username: string
  password: string
  enabled: boolean
}

export interface HeaderRule {
  id: number
  direction: string
  action: string
  headerName: string
  headerValue: string | null
}

export interface HeaderRuleInput {
  direction: string
  action: string
  headerName: string
  headerValue: string | null
}

export interface ApiRoute {
  id: number
  organizationId: number
  routeId: string
  name: string
  pathPattern: string
  targetBaseUrl: string
  targetPathPrefix: string
  requestsPerMinute: number | null
  responseTimeoutMs: number
  idempotencyEnabled: boolean
  active: boolean
  configurationVersion: number
  allowedMethods: string[]
  headerRules: HeaderRule[]
  createdAt: string
  updatedAt: string
}

export interface RouteInput {
  routeId: string
  name: string
  pathPattern: string
  targetBaseUrl: string
  targetPathPrefix: string
  requestsPerMinute: number | null
  responseTimeoutMs: number
  idempotencyEnabled: boolean
  active: boolean
  allowedMethods: string[]
  headerRules: HeaderRuleInput[]
}

export interface RouteVersion {
  id: number
  routeId: string
  versionNumber: number
  changeType: string
  configurationSnapshot: string
  createdAt: string
}

export interface AuditRecord {
  id: number
  actor: string
  action: string
  resourceType: string
  resourceId: string
  correlationId: string | null
  durationMs: number
  result: string
  details: string | null
  createdAt: string
}
