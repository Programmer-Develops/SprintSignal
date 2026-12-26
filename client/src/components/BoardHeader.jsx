import { useEffect, useRef, useState } from 'react'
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

export default function BoardHeader({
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
  onOpenAuthModal,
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

  return (
    <header className="board-header">
      <div className="header-left">
        <button
          type="button"
          className="icon-btn bordered mobile-menu-btn"
          onClick={onOpenMobileSidebar}
          aria-label="Open workspace boards"
        >
          <Menu size={17} />
        </button>

        <div className="board-title-group">
          <div className="board-title-row">
            <h1>{board?.title || 'SprintSignal'}</h1>
            {riskHealth && (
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
          {board?.sprintGoal && <p className="board-goal-line">{board.sprintGoal}</p>}
        </div>
      </div>

      <div className="header-right">
        <button
          type="button"
          className={`btn btn-pulse ${pulseOpen ? 'active' : ''}`}
          onClick={onTogglePulse}
        >
          <Activity size={15} />
          <span>Board Pulse</span>
          {riskCount > 0 && <span className="pulse-badge-count">{riskCount}</span>}
        </button>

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
                style={{ background: m.avatarColor || '#475569' }}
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
              style={{ background: user?.avatarColor || '#2563EB' }}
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
                          ? 'Full board, list & access control'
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
                Manage Board Access & Matrix
              </button>
              <button
                type="button"
                className="dropdown-action-btn"
                onClick={() => {
                  setRoleMenuOpen(false)
                  onOpenAuthModal()
                }}
              >
                <LogIn size={14} />
                Sign In / Register Account
              </button>
            </div>
          )}
        </div>

        <button
          type="button"
          className="icon-btn bordered"
          onClick={onToggleTheme}
          title={theme === 'dark' ? 'Switch to Daylight Studio' : 'Switch to Dark Studio'}
          aria-label="Toggle color theme"
        >
          {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
        </button>

        {canManageBoard(currentRole) && (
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
