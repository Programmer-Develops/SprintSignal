import { useEffect, useState } from 'react'
import { Lock, X } from 'lucide-react'
import { DEMO_PERSONAS } from '../utils/seedData'

export default function AuthModal({
  syncMode,
  onClose,
  onSignIn,
  onRegister,
  onSwitchDemoRole,
}) {
  const [tab, setTab] = useState('login')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    function onKeyDown(e) {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onClose])

  async function handleSubmit(e) {
    e.preventDefault()
    if (syncMode !== 'cloud') {
      setError('Account sign-in requires a connected SprintSignal API server. Use a Demo Persona below while offline.')
      return
    }
    setError('')
    setLoading(true)
    try {
      if (tab === 'login') {
        await onSignIn({ email, password })
      } else {
        await onRegister({ name, email, password })
      }
      onClose()
    } catch (err) {
      setError(err.message || 'Authentication failed.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div
      className="overlay-backdrop centered"
      role="presentation"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <section className="dialog-modal compact" role="dialog" aria-modal="true" aria-labelledby="auth-modal-title">
        <header className="dialog-header">
          <div>
            <h2 id="auth-modal-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Lock size={17} color="var(--accent)" />
              {tab === 'login' ? 'Sign in to SprintSignal' : 'Create your account'}
            </h2>
            <p>JWT-authenticated workspace with role-based access control.</p>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </header>

        <div className="dialog-body">
          <div className="auth-tabs" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'login'}
              className={`auth-tab ${tab === 'login' ? 'active' : ''}`}
              onClick={() => {
                setTab('login')
                setError('')
              }}
            >
              Sign In
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'register'}
              className={`auth-tab ${tab === 'register' ? 'active' : ''}`}
              onClick={() => {
                setTab('register')
                setError('')
              }}
            >
              Create Account
            </button>
          </div>

          <form id="auth-form" onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {tab === 'register' && (
              <div className="form-field">
                <label htmlFor="auth-name">Full Name</label>
                <input
                  id="auth-name"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Alex Rivera"
                />
              </div>
            )}

            <div className="form-field">
              <label htmlFor="auth-email">Work Email</label>
              <input
                id="auth-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="alex@team.dev"
              />
            </div>

            <div className="form-field">
              <label htmlFor="auth-password">Password</label>
              <input
                id="auth-password"
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 6 characters"
              />
            </div>

            {error && (
              <div className="form-error-banner" role="alert">
                {error}
              </div>
            )}

            <button type="submit" className="btn btn-primary" disabled={loading} style={{ width: '100%', height: 38 }}>
              {loading
                ? 'Authenticating...'
                : tab === 'login'
                  ? 'Sign In'
                  : 'Create Account & Starter Board'}
            </button>
          </form>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, paddingTop: 6, borderTop: '1px solid var(--border)' }}>
            <span className="field-label">Or switch instantly into a seeded demo persona</span>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
              {DEMO_PERSONAS.map((persona) => (
                <button
                  key={persona.email}
                  type="button"
                  className="btn btn-secondary"
                  style={{ height: 'auto', padding: '8px 6px', flexDirection: 'column', gap: 4 }}
                  onClick={async () => {
                    await onSwitchDemoRole(persona.role)
                    onClose()
                  }}
                >
                  <span className={`role-badge ${persona.role}`}>{persona.role}</span>
                  <span style={{ fontSize: 11.5 }}>{persona.name.split(' ')[0]}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}
