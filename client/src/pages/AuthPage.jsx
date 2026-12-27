import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  Activity,
  AlertOctagon,
  ArrowLeft,
  Eye,
  EyeOff,
  Moon,
  Shield,
  Sun,
} from 'lucide-react'
import BrandWordmark from '../components/BrandWordmark'
import { useWorkspaceContext } from '../context/WorkspaceContext'
import { DEMO_PERSONAS } from '../utils/seedData'
import '../styles/auth.css'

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

export default function AuthPage({ mode = 'login' }) {
  const isSignup = mode === 'signup'
  const navigate = useNavigate()
  const { syncMode, theme, toggleTheme, signIn, register, signInWithGoogle, switchDemoRole } =
    useWorkspaceContext()

  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [googleReady, setGoogleReady] = useState(false)
  const [error, setError] = useState('')
  const googleMountRef = useRef(null)

  useEffect(() => {
    if (!GOOGLE_CLIENT_ID || syncMode !== 'cloud') return
    let cancelled = false

    loadGoogleIdentityScript()
      .then((google) => {
        if (cancelled || !google?.accounts?.id || !googleMountRef.current) return
        google.accounts.id.initialize({
          client_id: GOOGLE_CLIENT_ID,
          callback: async (response) => {
            if (!response?.credential) return
            setError('')
            setSubmitting(true)
            try {
              await signInWithGoogle(response.credential)
              navigate('/app')
            } catch (err) {
              setError(err.message || 'Google Sign-In failed.')
            } finally {
              setSubmitting(false)
            }
          },
        })
        googleMountRef.current.innerHTML = ''
        google.accounts.id.renderButton(googleMountRef.current, {
          type: 'standard',
          theme: theme === 'dark' ? 'filled_black' : 'outline',
          size: 'large',
          text: 'continue_with',
          shape: 'rectangular',
          width: googleMountRef.current.offsetWidth || 372,
        })
        setGoogleReady(true)
      })
      .catch(() => {
        if (!cancelled) setGoogleReady(false)
      })

    return () => {
      cancelled = true
    }
  }, [navigate, signInWithGoogle, syncMode, theme])

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')

    if (isSignup && name.trim().length < 2) {
      setError('Please enter your full name (at least 2 characters).')
      return
    }
    if (!email.trim() || !email.includes('@')) {
      setError('Please enter a valid work email address.')
      return
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.')
      return
    }

    if (syncMode !== 'cloud') {
      setError(
        'Email/password authentication requires a live API connection. Use a seeded Demo Role below to explore immediately while offline.',
      )
      return
    }

    setSubmitting(true)
    try {
      if (isSignup) {
        await register({ name: name.trim(), email: email.trim(), password })
      } else {
        await signIn({ email: email.trim(), password })
      }
      navigate('/app')
    } catch (err) {
      setError(err.message || 'Authentication failed. Please check your credentials.')
    } finally {
      setSubmitting(false)
    }
  }

  async function handleDemoPersona(role) {
    setError('')
    setSubmitting(true)
    const ok = await switchDemoRole(role)
    setSubmitting(false)
    if (ok) navigate('/app')
  }

  function handleFallbackGoogle() {
    if (syncMode !== 'cloud') {
      setError('Google Sign-In requires a connected API server. Choose a Demo Role below while offline.')
      return
    }
    setError(
      'Google Sign-In activates automatically once VITE_GOOGLE_CLIENT_ID and GOOGLE_CLIENT_ID are configured.',
    )
  }

  return (
    <div className="auth-page">
      <header className="auth-topbar">
        <Link to="/" aria-label="SprintSignal home">
          <BrandWordmark />
        </Link>
        <div className="auth-topbar-right">
          <Link to="/" className="btn btn-ghost">
            <ArrowLeft size={14} />
            Back to overview
          </Link>
          <button
            type="button"
            className="icon-btn bordered"
            onClick={toggleTheme}
            aria-label="Toggle color theme"
          >
            {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
          </button>
        </div>
      </header>

      <main className="auth-main">
        <aside className="auth-aside">
          <div className="auth-aside-inner">
            <div>
              <span className="section-kicker">SprintSignal Workspace</span>
              <h1>
                Know what&apos;s moving.
                <br />
                Know what&apos;s <span style={{ color: 'var(--signal)' }}>at risk.</span>
              </h1>
            </div>
            <p>
              Sign in with your team account or launch directly with a pre-seeded Owner, Member, or
              Viewer session to evaluate server-enforced RBAC and grounded AI Board Pulse.
            </p>
            <ul className="auth-feature-list">
              <li>
                <AlertOctagon size={16} color="var(--signal)" style={{ flexShrink: 0, marginTop: 2 }} />
                <div>
                  <strong>Automatic risk surfacing</strong>
                  <span>Explicit blockers, overdue tasks, stalled work, dependencies, and WIP caps.</span>
                </div>
              </li>
              <li>
                <Activity size={16} style={{ flexShrink: 0, marginTop: 2 }} />
                <div>
                  <strong>Grounded AI Board Pulse</strong>
                  <span>Stand-up updates with clickable card citations — never invented facts.</span>
                </div>
              </li>
              <li>
                <Shield size={16} style={{ flexShrink: 0, marginTop: 2 }} />
                <div>
                  <strong>Server-enforced permissions</strong>
                  <span>JWT sessions with Express route-level Owner, Member, and Viewer checks.</span>
                </div>
              </li>
            </ul>
            <div className="sync-pill" style={{ width: 'fit-content' }}>
              <div className="sync-pill-left">
                <span className={`sync-dot ${syncMode === 'cloud' ? 'cloud' : 'offline'}`} />
                <span>{syncMode === 'cloud' ? 'API Connected · MongoDB Synced' : 'Offline Demo Ready'}</span>
              </div>
            </div>
          </div>
        </aside>

        <section className="auth-form-panel">
          <div className="auth-card">
            <div className="auth-card-head">
              <h2>{isSignup ? 'Create your account' : 'Sign in to SprintSignal'}</h2>
              <p>
                {isSignup
                  ? 'Start with a fresh sprint board and invite teammates by role.'
                  : 'Enter your credentials to access your sprint boards.'}
              </p>
            </div>

            <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 13 }} noValidate>
              {isSignup && (
                <div className="form-field">
                  <label htmlFor="auth-page-name">Full name</label>
                  <input
                    id="auth-page-name"
                    type="text"
                    autoComplete="name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Alex Rivera"
                    required
                  />
                </div>
              )}

              <div className="form-field">
                <label htmlFor="auth-page-email">Work email</label>
                <input
                  id="auth-page-email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="alex@company.com"
                  required
                />
              </div>

              <div className="form-field">
                <label htmlFor="auth-page-password">Password</label>
                <div className="password-input-wrap">
                  <input
                    id="auth-page-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete={isSignup ? 'new-password' : 'current-password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="At least 6 characters"
                    minLength={6}
                    required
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

              <button
                type="submit"
                className="btn btn-primary"
                disabled={submitting}
                style={{ width: '100%', height: 39 }}
              >
                {submitting
                  ? isSignup
                    ? 'Creating account...'
                    : 'Signing in...'
                  : isSignup
                    ? 'Create account'
                    : 'Sign in'}
              </button>
            </form>

            <div className="auth-or-divider" role="separator">
              <span>or</span>
            </div>

            <div className="google-auth-slot">
              {GOOGLE_CLIENT_ID && syncMode === 'cloud' && (
                <div
                  ref={googleMountRef}
                  className="google-gsi-mount"
                  style={{ display: googleReady ? 'flex' : 'none' }}
                />
              )}
              {(!GOOGLE_CLIENT_ID || !googleReady || syncMode !== 'cloud') && (
                <button
                  type="button"
                  className="btn-google"
                  disabled={submitting}
                  onClick={handleFallbackGoogle}
                >
                  <GoogleMark />
                  <span>Continue with Google</span>
                </button>
              )}
            </div>

            <div className="auth-demo-box">
              <span className="field-label">Instant RBAC Evaluation (Seeded JWT Sessions)</span>
              <div className="auth-demo-grid">
                {DEMO_PERSONAS.map((persona) => (
                  <button
                    key={persona.email}
                    type="button"
                    className="auth-demo-btn"
                    disabled={submitting}
                    onClick={() => handleDemoPersona(persona.role)}
                  >
                    <span className={`role-badge ${persona.role}`}>{persona.role}</span>
                    <span>{persona.name.split(' ')[0]}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="auth-switch-footer">
              {isSignup ? (
                <>
                  Already have an account? <Link to="/login">Sign in</Link>
                </>
              ) : (
                <>
                  New to SprintSignal? <Link to="/signup">Create an account</Link>
                </>
              )}
            </div>
          </div>
        </section>
      </main>
    </div>
  )
}
