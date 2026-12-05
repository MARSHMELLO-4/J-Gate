import type { Role } from './types'

export const SESSION_KEY = 'jgate.session'

export interface Session {
  token: string
  username: string
  role: Role
  organizationId: number | null
  expiresAt: number
}

export function readSession(): Session | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY)
    if (!raw) return null

    const value = JSON.parse(raw) as Partial<Session>
    if (!value.token || !value.role || typeof value.expiresAt !== 'number') {
      localStorage.removeItem(SESSION_KEY)
      return null
    }

    if (value.expiresAt <= Date.now()) {
      localStorage.removeItem(SESSION_KEY)
      return null
    }

    return {
      token: value.token,
      username: value.username ?? 'user',
      role: value.role,
      organizationId: value.organizationId ?? null,
      expiresAt: value.expiresAt,
    }
  } catch {
    return null
  }
}

export function writeSession(session: Session): void {
  localStorage.setItem(SESSION_KEY, JSON.stringify(session))
}

export function clearSession(): void {
  localStorage.removeItem(SESSION_KEY)
}

export function currentToken(): string | null {
  return readSession()?.token ?? null
}
