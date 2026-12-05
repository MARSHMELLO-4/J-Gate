import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import { navigate } from '../lib/router'
import { BrandMark, Icon } from '../components/Icon'
import { Button } from '../components/ui'

type ServiceState = 'checking' | 'online' | 'offline'

const currentYear = new Date().getFullYear()

export default function Login() {
  const { login } = useAuth()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [service, setService] = useState<ServiceState>('checking')

  useEffect(() => {
    let active = true
    api
      .health()
      .then(() => {
        if (active) setService('online')
      })
      .catch(() => {
        if (active) setService('offline')
      })
    return () => {
      active = false
    }
  }, [])

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setError(null)

    if (!username.trim() || !password) {
      setError('Enter your username and password to continue.')
      return
    }

    setLoading(true)
    try {
      await login(username.trim(), password)
      navigate('/', { replace: true })
    } catch (requestError) {
      setError(
        requestError instanceof Error ? requestError.message : 'Unable to sign in right now.',
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="login-shell">
      <section className="login-brand">
        <div className="login-glow login-glow-a" aria-hidden="true" />
        <div className="login-glow login-glow-b" aria-hidden="true" />
        <div className="login-grid" aria-hidden="true" />

        <div className="login-brand-top">
          <span className="brand-mark brand-mark-lg">
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none">
              <path
                d="M5 7h14M5 12h9M5 17h14"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
              />
              <circle cx="17.5" cy="12" r="2.4" fill="currentColor" />
            </svg>
          </span>
          <span className="login-brand-name">J-Gate</span>
        </div>

        <div className="login-brand-copy">
          <span className="login-eyebrow">API management, unified</span>
          <h1>One control plane for every route you expose.</h1>
          <p>
            Provision tenants, publish versioned API routes and keep a complete audit
            trail — all from a single, secure workspace.
          </p>

          <ul className="login-features">
            <li>
              <span className="login-feature-icon">
                <Icon name="layers" size={16} />
              </span>
              <div>
                <strong>Versioned configuration</strong>
                <span>Every route change is snapshotted and reversible.</span>
              </div>
            </li>
            <li>
              <span className="login-feature-icon">
                <Icon name="shield" size={16} />
              </span>
              <div>
                <strong>Tenant isolation by design</strong>
                <span>Scoped JWT access keeps each workspace separate.</span>
              </div>
            </li>
            <li>
              <span className="login-feature-icon">
                <Icon name="audit" size={16} />
              </span>
              <div>
                <strong>Auditable operations</strong>
                <span>Track every actor, action and correlation ID.</span>
              </div>
            </li>
          </ul>
        </div>

        <div className="login-brand-foot">
          <span>J-Gate</span>
          <span className="login-foot-sep" />
          <span>Management console</span>
        </div>
      </section>

      <section className="login-panel">
        <div className="login-card">
          <div className="login-mobile-brand">
            <BrandMark size={40} />
            <span>J-Gate</span>
          </div>

          <header className="login-heading">
            <h2>Sign in</h2>
            <p>Use your J-Gate management credentials to access the console.</p>
          </header>

          <div className={`login-status login-status-${service}`}>
            <span className="login-status-dot" />
            {service === 'online'
              ? 'API Management service is online'
              : service === 'offline'
                ? 'API Management service is unreachable'
                : 'Checking service status…'}
          </div>

          {error && (
            <div className="alert alert-error" role="alert">
              <Icon name="alert" size={18} />
              <div className="alert-message">{error}</div>
            </div>
          )}

          <form className="login-form" onSubmit={handleSubmit}>
            <label className="field">
              <span className="field-label">Username</span>
              <span className="input-with-icon">
                <Icon name="user" size={17} />
                <input
                  className="input"
                  value={username}
                  onChange={(event) => setUsername(event.target.value)}
                  placeholder="platform-admin"
                  autoComplete="username"
                  autoFocus
                />
              </span>
            </label>

            <label className="field">
              <span className="field-label">Password</span>
              <span className="input-with-icon">
                <Icon name="lock" size={17} />
                <input
                  className="input"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="Enter your password"
                  autoComplete="current-password"
                />
                <button
                  type="button"
                  className="password-toggle"
                  onClick={() => setShowPassword((value) => !value)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  <Icon name={showPassword ? 'eye-off' : 'eye'} size={17} />
                </button>
              </span>
            </label>

            <Button type="submit" loading={loading} className="login-submit">
              Sign in to console
              <Icon name="arrow-right" size={16} />
            </Button>
          </form>

          <div className="login-hint">
            <Icon name="info" size={15} />
            <span>
              Accounts are seeded in <code>api-management-service</code>. The default platform
              account is <code>platform-admin</code>.
            </span>
          </div>
        </div>

        <footer className="login-panel-foot">
          <span>Tenant isolation · JWT protected</span>
          <span>© {currentYear} J-Gate</span>
        </footer>
      </section>
    </div>
  )
}
