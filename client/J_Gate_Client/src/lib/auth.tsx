import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { api } from './api'
import { clearSession, readSession, writeSession } from './session'
import type { Session } from './session'

interface AuthContextValue {
  session: Session | null
  login: (username: string, password: string) => Promise<Session>
  logout: () => void
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(() => readSession())

  useEffect(() => {
    const onUnauthorized = () => setSession(null)
    window.addEventListener('jgate:unauthorized', onUnauthorized)
    return () => window.removeEventListener('jgate:unauthorized', onUnauthorized)
  }, [])

  useEffect(() => {
    if (!session) return

    const remaining = session.expiresAt - Date.now()
    if (remaining <= 0) {
      clearSession()
      setSession(null)
      return
    }

    const timer = window.setTimeout(() => {
      clearSession()
      setSession(null)
    }, remaining)

    return () => window.clearTimeout(timer)
  }, [session])

  const login = useCallback(async (username: string, password: string) => {
    const response = await api.login(username, password)
    const nextSession: Session = {
      token: response.token,
      username,
      role: response.role,
      organizationId: response.organisationId,
      expiresAt: Date.now() + response.expiresInSeconds * 1000,
    }
    writeSession(nextSession)
    setSession(nextSession)
    return nextSession
  }, [])

  const logout = useCallback(() => {
    clearSession()
    setSession(null)
  }, [])

  const value = useMemo(
    () => ({ session, login, logout }),
    [session, login, logout],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth must be used inside <AuthProvider>')
  }
  return context
}
