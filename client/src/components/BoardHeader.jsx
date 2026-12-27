import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Activity,
  ChevronDown,
  LogIn,
  Menu,
  Moon,
  Settings,
  Shield,
  Sun,
  Users,
} from 'lucide-react'
import { DEMO_PERSONAS } from '../utils/seedData'
import { canManageBoard } from '../utils/permissions'

const VIEW_HEADERS = {
  'my-tasks': {
    title: 'My Tasks',
    subtitle: 'Active deliverables and flagged risks assigned to you across all projects.',
  },
  inbox: {
    title: 'Signals Inbox',
    subtitle: 'Live blockers, deadline alerts, WIP breaches, and persisted workspace audit events.',
  },
  settings: {
    title: 'Access & Settings',
    subtitle: 'Project metadata, team members, and server-enforced Owner / Member / Viewer permissions.',
  },
}

export default function BoardHeader({
  activeView = 'board',
  board,
  user,
  currentRole,
  riskHealth,
  theme,
  pulseOpen,
  onToggleTheme,
  onOpenMobileSidebar,
  onTogglePulse,
  onOpenTeamModal,
  onOpenSettingsModal,
  onSwitchDemoRole,
}) {
  const [roleMenuOpen, setRoleMenuOpen] = useState(false)
  const menuRef = useRef(null)

  useEffect(() => {
    function handleOutside(e) {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setRoleMenuOpen(false)
      }
    }
    document.addEventListener('mousedown', handleOutside)
    return () => document.removeEventListener('mousedown', handleOutside)
  }, [])

  const riskCount = riskHealth?.metrics?.atRisk || 0
  const members = board?.members || []
  const viewMeta = VIEW_HEADERS[activeView]

  return (
    <header className="board-header">
      <div className="header-left">
        <button
          type="button"
          className="icon-btn bordered mobile-menu-btn"
          onClick={onOpenMobileSidebar}
          aria-label="Open workspace navigation"
        >
          <Menu size={17} />
        </button>

        <div className="board-title-group">
          <div className="board-title-row">
            <h1>{viewMeta ? viewMeta.title : board?.title || 'SprintSignal'}</h1>
            {activeView === 'board' && riskHealth && (
              <button
                type="button"
                className={`health-chip ${riskHealth.status}`}
                onClick={onTogglePulse}
                title="Open AI Board Pulse breakdown"
              >
                <span className="mono-score">{riskHealth.score}/100</span>
                <span>{riskHealth.label}</span>
              </button>
            )}
          </div>
          {(viewMeta?.subtitle || board?.sprintGoal) && (
            <p className="board-goal-line">{viewMeta ? viewMeta.subtitle : board.sprintGoal}</p>
          )}
        </div>
      </div>

      <div className="header-right">
        {activeView === 'board' && (
          <button
            type="button"
            className={`btn btn-pulse ${pulseOpen ? 'active' : ''}`}
            onClick={onTogglePulse}
          >
            <Activity size={14} color={pulseOpen ? 'currentColor' : 'var(--signal)'} />
            <span>Board Pulse</span>
            {riskCount > 0 && <span className="pulse-badge-count">{riskCount}</span>}
          </button>
        )}

        <button
          type="button"
          className="team-trigger"
          onClick={onOpenTeamModal}
          title="View team members and RBAC permissions"
        >
          <div className="avatar-stack">
            {members.slice(0, 3).map((m) => (
              <span
                key={m.email}
                className="avatar-circle sm"
                style={{ background: m.avatarColor || '#404040' }}
              >
                {m.initials}
              </span>
            ))}
          </div>
          <span className="hide-sm">
            <Users size={13} style={{ verticalAlign: '-2px', marginRight: 4 }} />
            Access
          </span>
        </button>

        <div className="role-menu-wrapper" ref={menuRef}>
          <button
            type="button"
            className="role-switcher-trigger"
            onClick={() => setRoleMenuOpen((v) => !v)}
            aria-expanded={roleMenuOpen}
            aria-haspopup="menu"
          >
            <span
              className="avatar-circle sm"
              style={{ background: user?.avatarColor || '#171717' }}
            >
              {user?.initials || 'U'}
            </span>
            <span className="user-label-text">{user?.name?.split(' ')[0] || 'User'}</span>
            <span className={`role-badge ${currentRole}`}>{currentRole}</span>
            <ChevronDown size={13} />
          </button>

          {roleMenuOpen && (
            <div className="role-dropdown" role="menu">
              <div className="dropdown-header">
                <strong>{user?.name}</strong>
                <span>{user?.email}</span>
              </div>

              <div className="dropdown-label">Instant RBAC Demo Switcher</div>
              {DEMO_PERSONAS.map((persona) => {
                const isCurrent = user?.email?.toLowerCase() === persona.email.toLowerCase()
                return (
                  <button
                    key={persona.email}
                    type="button"
                    role="menuitem"
                    className={`dropdown-persona ${isCurrent ? 'active' : ''}`}
                    onClick={async () => {
                      setRoleMenuOpen(false)
                      if (!isCurrent) await onSwitchDemoRole(persona.role)
                    }}
                  >
                    <span
                      className="avatar-circle sm"
                      style={{ background: persona.avatarColor }}
                    >
                      {persona.initials}
                    </span>
                    <div className="dropdown-persona-info">
                      <strong>{persona.name}</strong>
                      <span>
                        {persona.role === 'owner'
                          ? 'Full project, list & access control'
                          : persona.role === 'member'
                            ? 'Create, edit & drag cards'
                            : 'Read-only + Board Pulse'}
                      </span>
                    </div>
                    <span className={`role-badge ${persona.role}`}>{persona.role}</span>
                  </button>
                )
              })}

              <div className="dropdown-divider" />
              <button
                type="button"
                className="dropdown-action-btn"
                onClick={() => {
                  setRoleMenuOpen(false)
                  onOpenTeamModal()
                }}
              >
                <Shield size={14} />
                Manage Board Access &amp; Matrix
              </button>
              <Link
                to="/login"
                className="dropdown-action-btn"
                onClick={() => setRoleMenuOpen(false)}
              >
                <LogIn size={14} />
                Sign In / Create Account Page
              </Link>
            </div>
          )}
        </div>

        <button
          type="button"
          className="icon-btn bordered"
          onClick={onToggleTheme}
          title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          aria-label="Toggle color theme"
        >
          {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
        </button>

        {activeView === 'board' && canManageBoard(currentRole) && (
          <button
            type="button"
            className="icon-btn bordered"
            onClick={onOpenSettingsModal}
            title="Board settings"
            aria-label="Board settings"
          >
            <Settings size={15} />
          </button>
        )}
      </div>
    </header>
  )
}
