import { Link } from 'react-router-dom'
import {
  Activity,
  AlertOctagon,
  ArrowRight,
  Check,
  Gauge,
  GitBranch,
  Kanban,
  Lock,
  Minus,
  Moon,
  Server,
  Shield,
  Sun,
} from 'lucide-react'
import BrandWordmark from '../components/BrandWordmark'
import SignalNetworkCanvas from '../components/SignalNetworkCanvas'
import LandingBoardPreview from '../components/LandingBoardPreview'
import { useWorkspaceContext } from '../context/WorkspaceContext'
import { PERMISSION_MATRIX_ROWS } from '../utils/permissions'
import '../styles/landing.css'

export default function LandingPage() {
  const { theme, toggleTheme } = useWorkspaceContext()

  return (
    <div className="landing-page">
      <header className="landing-nav">
        <div className="landing-container landing-nav-inner">
          <Link to="/" aria-label="SprintSignal home">
            <BrandWordmark />
          </Link>

          <nav className="landing-nav-links" aria-label="Primary">
            <a href="#product">Product</a>
            <a href="#features">Features</a>
            <a href="#security">Security</a>
            <a href="#about">About</a>
          </nav>

          <div className="landing-nav-actions">
            <button
              type="button"
              className="icon-btn bordered"
              onClick={toggleTheme}
              aria-label="Toggle color theme"
              title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            >
              {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
            </button>
            <Link to="/login" className="btn btn-ghost">
              Sign in
            </Link>
            <Link to="/app" className="btn btn-primary">
              Get started
            </Link>
          </div>
        </div>
      </header>

      <main>
        {/* HERO + INTERACTIVE SIGNAL VISUALIZATION + LIVE BOARD PREVIEW */}
        <section className="landing-hero">
          <SignalNetworkCanvas theme={theme} />
          <div className="landing-container hero-content">
            <div className="hero-header">
              <div className="hero-eyebrow">
                <span className="eyebrow-dot" />
                <span>Risk-aware sprint management</span>
              </div>
              <h1 className="hero-title">
                Know what&apos;s moving.
                <br />
                Know what&apos;s <span className="hero-title-signal">at risk.</span>
              </h1>
              <p className="hero-subtitle">
                A risk-aware workspace that helps teams manage sprints, uncover blockers, and
                deliver with confidence.
              </p>
              <div className="hero-cta-row">
                <Link to="/app" className="hero-btn-primary">
                  Get started
                  <ArrowRight size={15} />
                </Link>
                <a href="#walkthrough" className="hero-btn-secondary">
                  Explore product
                </a>
              </div>
            </div>

            <LandingBoardPreview />
          </div>
        </section>

        {/* PROBLEM STATEMENT */}
        <section id="product" className="landing-section">
          <div className="landing-container">
            <span className="section-kicker">The problem</span>
            <h2 className="section-heading">
              Teams lose visibility the moment work gets blocked.
            </h2>
            <p className="section-lead">
              Traditional Kanban boards treat healthy work and stalled work the same. Delivery
              risks stay buried inside card comments until a release slips.
            </p>

            <div className="problem-grid">
              <article className="problem-cell">
                <span className="cell-index">01 / SILENT BLOCKERS</span>
                <h3>Blockers hide inside card descriptions</h3>
                <p>
                  When a task waits on a secret rotation, API review, or upstream fix, it sits in
                  the same column as moving work unless someone opens every card manually.
                </p>
              </article>
              <article className="problem-cell">
                <span className="cell-index">02 / STALLED MOMENTUM</span>
                <h3>In Progress stops meaning in motion</h3>
                <p>
                  Cards left untouched for four or five days silently erode sprint confidence while
                  deadlines pass without triggering a clear team signal.
                </p>
              </article>
              <article className="problem-cell">
                <span className="cell-index">03 / HIDDEN BOTTLENECKS</span>
                <h3>WIP limits and dependencies go unchecked</h3>
                <p>
                  Overloaded columns, cascading downstream tasks, and overloaded assignees pile up
                  gradually until stand-up turns into status archaeology.
                </p>
              </article>
            </div>
          </div>
        </section>

        {/* CORE FEATURES */}
        <section id="features" className="landing-section">
          <div className="landing-container">
            <span className="section-kicker">Capabilities</span>
            <h2 className="section-heading">
              Built to surface sprint signals, not just move cards.
            </h2>
            <p className="section-lead">
              Every visual indicator and stand-up summary is computed directly from live board
              state in MongoDB.
            </p>

            <div className="features-grid">
              <article className="feature-tile wide signal-accent">
                <div className="feature-icon-box">
                  <Activity size={16} />
                </div>
                <h3>Grounded AI Board Pulse</h3>
                <p>
                  Turns the live board into a structured stand-up update answering what got done,
                  what is blocked or at risk and why, and what to prioritize next. Every insight
                  cites real card keys that spotlight and open directly on the board.
                </p>
              </article>

              <article className="feature-tile wide">
                <div className="feature-icon-box">
                  <Kanban size={16} />
                </div>
                <h3>Risk-aware Kanban board</h3>
                <p>
                  Cards automatically surface explicit blockers, overdue dates, stalled duration,
                  and health severity directly on the board face with restrained red and amber
                  signals alongside drag-and-drop persistence.
                </p>
              </article>

              <article className="feature-tile">
                <div className="feature-icon-box">
                  <GitBranch size={16} />
                </div>
                <h3>Dependency tracking</h3>
                <p>
                  Link cards via Blocked By dependencies so unfinished upstream tasks immediately
                  flag downstream impact across columns.
                </p>
              </article>

              <article className="feature-tile">
                <div className="feature-icon-box">
                  <Gauge size={16} />
                </div>
                <h3>Work-in-progress monitoring</h3>
                <p>
                  Set per-column WIP caps (for example 3 active tasks). Breaches trigger inline
                  column alerts and factor directly into sprint health scoring.
                </p>
              </article>

              <article className="feature-tile">
                <div className="feature-icon-box">
                  <Shield size={16} />
                </div>
                <h3>Role-based permissions</h3>
                <p>
                  Owner, Member, and Viewer roles are enforced on both the React workspace and
                  Express API routes with strict HTTP 403 guards.
                </p>
              </article>
            </div>
          </div>
        </section>

        {/* PRODUCT WALKTHROUGH */}
        <section id="walkthrough" className="landing-section">
          <div className="landing-container">
            <span className="section-kicker">Workflow</span>
            <h2 className="section-heading">How a task moves through a SprintSignal cycle.</h2>
            <p className="section-lead">
              From ticket creation to resolution, SprintSignal keeps blockers and dependencies
              visible at every transition.
            </p>

            <div className="walkthrough-grid">
              <article className="walkthrough-step">
                <div className="walkthrough-step-top">
                  <span className="walkthrough-num">STEP 01</span>
                  <span className="walkthrough-stage">Backlog</span>
                </div>
                <h3>Capture scope & dependencies</h3>
                <p>
                  Assign an owner, priority, target due date, checklist, and any upstream task
                  dependency before work enters the active sprint.
                </p>
              </article>

              <article className="walkthrough-step">
                <div className="walkthrough-step-top">
                  <span className="walkthrough-num">STEP 02</span>
                  <span className="walkthrough-stage danger">Signal Active</span>
                </div>
                <h3>Risks surface automatically</h3>
                <p>
                  If a card is flagged blocked, slips past its deadline, stalls for 3+ days, or
                  pushes a column over its WIP cap, the Risk Engine flags it immediately.
                </p>
              </article>

              <article className="walkthrough-step">
                <div className="walkthrough-step-top">
                  <span className="walkthrough-num">STEP 03</span>
                  <span className="walkthrough-stage">Board Pulse</span>
                </div>
                <h3>Run grounded stand-up brief</h3>
                <p>
                  Open Board Pulse to review prioritized actions tied to exact task keys. Click any
                  citation to locate the card and unblock it on the spot.
                </p>
              </article>

              <article className="walkthrough-step">
                <div className="walkthrough-step-top">
                  <span className="walkthrough-num">STEP 04</span>
                  <span className="walkthrough-stage success">Done</span>
                </div>
                <h3>Ship & recover sprint health</h3>
                <p>
                  Dragging a resolved task into Done timestamps completion, clears active blockers,
                  unblocks downstream cards, and updates the health score.
                </p>
              </article>
            </div>
          </div>
        </section>

        {/* SECURITY & SERVER-ENFORCED RBAC */}
        <section id="security" className="landing-section">
          <div className="landing-container">
            <div className="security-split">
              <div>
                <span className="section-kicker">Access control</span>
                <h2 className="section-heading">Server-enforced permissions by default.</h2>
                <p className="section-lead" style={{ marginBottom: 0 }}>
                  UI controls adapt cleanly to your role, while Express middleware validates every
                  JWT session and board membership before any write reaches MongoDB.
                </p>

                <div className="security-points">
                  <div className="security-point">
                    <Lock size={16} style={{ flexShrink: 0, marginTop: 2 }} />
                    <div>
                      <strong>JWT Authentication + Google Sign-In</strong>
                      <p>
                        Bcrypt password hashing, signed Bearer tokens, and server-side Google ID
                        token verification with automatic starter-board provisioning.
                      </p>
                    </div>
                  </div>
                  <div className="security-point">
                    <Server size={16} style={{ flexShrink: 0, marginTop: 2 }} />
                    <div>
                      <strong>Route-level RBAC middleware</strong>
                      <p>
                        Every mutation route checks <code>requireBoardRole</code> on the server.
                        Unauthorized Viewer writes return structured HTTP 403 responses and roll
                        back optimistic UI state.
                      </p>
                    </div>
                  </div>
                  <div className="security-point">
                    <AlertOctagon size={16} color="var(--signal)" style={{ flexShrink: 0, marginTop: 2 }} />
                    <div>
                      <strong>Audit trail & Owner protection</strong>
                      <p>
                        Board membership changes, moves, and blocker flags are logged with actor
                        role attribution, and the last remaining Owner cannot be removed.
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              <div className="rbac-card">
                <div className="rbac-card-header">
                  <span>Permission Matrix</span>
                  <span className="rbac-code-pill">requireBoardRole()</span>
                </div>
                <table className="permission-table" style={{ border: 0, borderRadius: 0 }}>
                  <thead>
                    <tr>
                      <th>Capability</th>
                      <th>Owner</th>
                      <th>Member</th>
                      <th>Viewer</th>
                    </tr>
                  </thead>
                  <tbody>
                    {PERMISSION_MATRIX_ROWS.map((row) => (
                      <tr key={row.capability}>
                        <td>{row.capability}</td>
                        <td>
                          {row.owner ? (
                            <Check size={14} className="perm-yes" />
                          ) : (
                            <Minus size={14} className="perm-no" />
                          )}
                        </td>
                        <td>
                          {row.member ? (
                            <Check size={14} className="perm-yes" />
                          ) : (
                            <Minus size={14} className="perm-no" />
                          )}
                        </td>
                        <td>
                          {row.viewer ? (
                            <Check size={14} className="perm-yes" />
                          ) : (
                            <Minus size={14} className="perm-no" />
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </section>

        {/* ABOUT & FINAL CTA */}
        <section id="about" className="landing-section">
          <div className="landing-container">
            <div className="final-cta-box">
              <div>
                <span className="section-kicker" style={{ marginBottom: 6 }}>
                  Ready to inspect
                </span>
                <h2>Explore the live SprintSignal workspace.</h2>
                <p>
                  Open the pre-seeded workspace with instant Owner, Member, and Viewer switching, or
                  create your own account to start a fresh sprint board.
                </p>
              </div>
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                <Link to="/signup" className="hero-btn-secondary">
                  Create account
                </Link>
                <Link to="/app" className="hero-btn-primary">
                  Launch workspace
                  <ArrowRight size={15} />
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="landing-footer">
        <div className="landing-container footer-inner">
          <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
            <BrandWordmark size="sm" />
            <span className="footer-copy">
              Risk-aware Kanban, Grounded Board Pulse &amp; Server-Enforced RBAC.
            </span>
          </div>
          <div className="footer-links">
            <Link to="/app">Workspace</Link>
            <Link to="/login">Sign in</Link>
            <Link to="/signup">Create account</Link>
            <a
              href="https://github.com/Programmer-Develops/SprintSignal"
              target="_blank"
              rel="noreferrer"
            >
              GitHub
            </a>
          </div>
        </div>
      </footer>
    </div>
  )
}
