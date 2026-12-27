import { useEffect, useRef, useState } from 'react'
import { Eye, EyeOff, Lock, X } from 'lucide-react'
import { DEMO_PERSONAS } from '../utils/seedData'

const GOOGLE_CLIENT_ID = (import.meta.env.VITE_GOOGLE_CLIENT_ID || '').trim()

function GoogleMark() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.55-.2-2.27H12v4.3h6.44a5.5 5.5 0 0 1-2.39 3.61v3h3.87c2.26-2.08 3.57-5.15 3.57-8.64Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.87-3c-1.07.72-2.44 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.95H1.28v3.1A12 12 0 0 0 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.29a7.2 7.2 0 0 1 0-4.58v-3.1H1.28a12 12 0 0 0 0 10.78l4-3.1Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.76c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.28 6.61l4 3.1c.95-2.84 3.6-4.95 6.72-4.95Z"
      />
    </svg>
  )
}

function loadGoogleIdentityScript() {
  if (typeof window === 'undefined') return Promise.reject(new Error('No window'))
  if (window.google?.accounts?.id) return Promise.resolve(window.google)

  const existing = document.querySelector('script[data-google-gsi="true"]')
  if (existing) {
    return new Promise((resolve, reject) => {
      existing.addEventListener('load', () => resolve(window.google))
      existing.addEventListener('error', () => reject(new Error('Failed to load Google script')))
    })
  }

  return new Promise((resolve, reject) => {
    const script = document.createElement('script')
    script.src = 'https://accounts.google.com/gsi/client'
    script.async = true
    script.defer = true
    script.dataset.googleGsi = 'true'
    script.onload = () => resolve(window.google)
    script.onerror = () => reject(new Error('Failed to load Google Sign-In script'))
    document.head.appendChild(script)
  })
}

export default function AuthModal({
  syncMode,
  theme,
  onClose,
  onSignIn,
  onRegister,
  onGoogleSignIn,
  onSwitchDemoRole,
}) {
  const [tab, setTab] = useState('login')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [googleReady, setGoogleReady] = useState(false)
  const [error, setError] = useState('')
  const googleBtnContainerRef = useRef(null)

  useEffect(() => {
    function onKeyDown(e) {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onClose])

  useEffect(() => {
    if (!GOOGLE_CLIENT_ID || syncMode !== 'cloud') return
    let cancelled = false

    loadGoogleIdentityScript()
      .then((google) => {
        if (cancelled || !google?.accounts?.id || !googleBtnContainerRef.current) return
        google.accounts.id.initialize({
          client_id: GOOGLE_CLIENT_ID,
          callback: async (response) => {
            if (!response?.credential) return
            setError('')
            setLoading(true)
            try {
              await onGoogleSignIn(response.credential)
              onClose()
            } catch (err) {
              setError(err.message || 'Google Sign-In failed.')
            } finally {
              setLoading(false)
            }
          },
        })
        googleBtnContainerRef.current.innerHTML = ''
        google.accounts.id.renderButton(googleBtnContainerRef.current, {
          type: 'standard',
          theme: theme === 'dark' ? 'filled_black' : 'outline',
          size: 'large',
          text: 'continue_with',
          shape: 'rectangular',
          width: googleBtnContainerRef.current.offsetWidth || 414,
        })
        setGoogleReady(true)
      })
      .catch(() => {
        if (!cancelled) setGoogleReady(false)
      })

    return () => {
      cancelled = true
    }
  }, [onClose, onGoogleSignIn, syncMode, theme])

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

  function handleFallbackGoogleClick() {
    if (syncMode !== 'cloud') {
      setError('Google Sign-In requires a connected API server. Use a Demo Persona below while offline.')
      return
    }
    setError(
      'Google Sign-In is ready once VITE_GOOGLE_CLIENT_ID (Vercel) and GOOGLE_CLIENT_ID (Render) are configured.',
    )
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
              <div className="password-input-wrap">
                <input
                  id="auth-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 6 characters"
                />
                <button
                  type="button"
                  className="password-toggle-btn"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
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

          <div className="auth-or-divider" role="separator">
            <span>or</span>
          </div>

          <div className="google-auth-slot">
            {GOOGLE_CLIENT_ID && syncMode === 'cloud' && (
              <div
                ref={googleBtnContainerRef}
                className="google-gsi-mount"
                style={{ display: googleReady ? 'flex' : 'none' }}
              />
            )}
            {(!GOOGLE_CLIENT_ID || !googleReady || syncMode !== 'cloud') && (
              <button
                type="button"
                className="btn-google"
                disabled={loading}
                onClick={handleFallbackGoogleClick}
              >
                <GoogleMark />
                <span>Continue with Google</span>
              </button>
            )}
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, paddingTop: 10, borderTop: '1px solid var(--border)' }}>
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
