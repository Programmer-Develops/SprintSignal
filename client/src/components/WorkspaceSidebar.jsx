import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Bell,
  CheckSquare,
  Plus,
  RefreshCw,
  Settings,
  X,
} from 'lucide-react'
import BrandWordmark from './BrandWordmark'
import { analyzeBoardRisks } from '../utils/riskEngine'

export default function WorkspaceSidebar({
  boards,
  activeBoardId,
  activeView,
  activeRisk,
  user,
  currentRole,
  syncMode,
  canCreateBoard,
  isOpen,
  onCloseMobile,
  onSelectView,
  onSelectBoard,
  onCreateBoard,
  onReconnect,
  onOpenAuthModal,
}) {
  const [creating, setCreating] = useState(false)
  const [title, setTitle] = useState('')
  const [goal, setGoal] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const { myTaskCount, totalSignalCount } = useMemo(() => {
    const email = (user?.email || '').toLowerCase()
    let mine = 0
    let signals = 0
    for (const board of boards) {
      const analysis = analyzeBoardRisks(board)
      signals +=
        analysis.blockedCards.length +
        analysis.overdueCards.filter(
          (o) => !analysis.blockedCards.some((b) => b.card.id === o.card.id),
        ).length +
        analysis.wipBreaches.length

      for (const list of board.lists) {
        if (list.stage === 'done') continue
        for (const card of list.cards) {
          if ((card.assigneeEmail || '').toLowerCase() === email) mine += 1
        }
      }
    }
    return { myTaskCount: mine, totalSignalCount: signals }
  }, [boards, user?.email])

  async function handleCreate(e) {
    e.preventDefault()
    if (!title.trim() || submitting) return
    setSubmitting(true)
    const created = await onCreateBoard({ title: title.trim(), sprintGoal: goal.trim() })
    setSubmitting(false)
    if (created) {
      setTitle('')
      setGoal('')
      setCreating(false)
      onSelectView('board')
      onCloseMobile()
    }
  }

  const metrics = activeRisk?.health?.metrics
  const completionPct =
    metrics && metrics.total > 0 ? Math.round((metrics.done / metrics.total) * 100) : 0

  return (
    <>
      {isOpen && <div className="sidebar-backdrop" onClick={onCloseMobile} />}
      <aside className={`workspace-sidebar ${isOpen ? 'open' : ''}`} aria-label="Workspace navigation">
        <div className="sidebar-brand">
          <Link to="/" title="Back to SprintSignal overview" style={{ display: 'inline-flex', alignItems: 'center' }}>
            <BrandWordmark size="sm" />
          </Link>
          {isOpen && (
            <button type="button" className="icon-btn sm" onClick={onCloseMobile} aria-label="Close sidebar">
              <X size={16} />
            </button>
          )}
        </div>

        {/* Workspace Primary Views */}
        <nav className="sidebar-primary-nav" aria-label="Workspace views">
          <button
            type="button"
            className={`sidebar-nav-link ${activeView === 'my-tasks' ? 'active' : ''}`}
            onClick={() => {
              onSelectView('my-tasks')
              onCloseMobile()
            }}
          >
            <CheckSquare size={14} />
            <span>My Tasks</span>
            {myTaskCount > 0 && <span className="sidebar-pill-count">{myTaskCount}</span>}
          </button>

          <button
            type="button"
            className={`sidebar-nav-link ${activeView === 'inbox' ? 'active' : ''}`}
            onClick={() => {
              onSelectView('inbox')
              onCloseMobile()
            }}
          >
            <Bell size={14} />
            <span>Signals Inbox</span>
            {totalSignalCount > 0 && (
              <span className="sidebar-pill-count danger">{totalSignalCount}</span>
            )}
          </button>

          <button
            type="button"
            className={`sidebar-nav-link ${activeView === 'settings' ? 'active' : ''}`}
            onClick={() => {
              onSelectView('settings')
              onCloseMobile()
            }}
          >
            <Settings size={14} />
            <span>Access &amp; Settings</span>
          </button>
        </nav>

        <div className="sidebar-section">
          <div className="sidebar-section-header">
            <span>Projects ({boards.length})</span>
            {canCreateBoard && (
              <button
                type="button"
                className="icon-btn sm"
                title="Create new project board"
                aria-label="Create new project board"
                onClick={() => setCreating((v) => !v)}
              >
                <Plus size={14} />
              </button>
            )}
          </div>

          {creating && (
            <form className="inline-create-board" onSubmit={handleCreate}>
              <input
                autoFocus
                placeholder="Project name (e.g. Q2 API)"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                maxLength={80}
              />
              <input
                placeholder="Sprint goal (optional)"
                value={goal}
                onChange={(e) => setGoal(e.target.value)}
                maxLength={160}
              />
              <div className="inline-create-actions">
                <button
                  type="button"
                  className="btn btn-sm btn-ghost"
                  onClick={() => {
                    setCreating(false)
                    setTitle('')
                    setGoal('')
                  }}
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-sm btn-primary" disabled={!title.trim() || submitting}>
                  {submitting ? 'Creating...' : 'Create'}
                </button>
              </div>
            </form>
          )}

          <nav className="board-nav-list" aria-label="Sprint projects">
            {boards.map((board) => {
              const summary = board.riskSummary || analyzeBoardRisks(board).health
              const totalCards = board.lists.reduce((sum, l) => sum + (l.cards?.length || 0), 0)
              const active = activeView === 'board' && board.id === activeBoardId
              return (
                <button
                  key={board.id}
                  type="button"
                  className={`board-nav-item ${active ? 'active' : ''}`}
                  onClick={() => {
                    onSelectBoard(board.id)
                    onSelectView('board')
                    onCloseMobile()
                  }}
                >
                  <span className={`health-dot ${summary.status}`} title={`Health: ${summary.label}`} />
                  <div className="board-nav-meta">
                    <span className="board-nav-title">{board.title}</span>
                    <span className="board-nav-sub">
                      {totalCards} {totalCards === 1 ? 'task' : 'tasks'} · {summary.label}
                    </span>
                  </div>
                  <span className="board-nav-score">{summary.score}</span>
                </button>
              )
            })}
          </nav>
        </div>

        <div className="sidebar-footer">
          {metrics && (
            <div className="sidebar-health-card">
              <div className="sidebar-health-top">
                <span>Sprint Completion</span>
                <span style={{ fontFamily: 'var(--font-mono)' }}>{completionPct}%</span>
              </div>
              <div className="progress-track">
                <div className="progress-fill" style={{ width: `${completionPct}%` }} />
              </div>
              <div className="sidebar-health-stats">
                <div className={`mini-stat ${metrics.blocked > 0 ? 'danger' : ''}`}>
                  <strong>{metrics.blocked}</strong>
                  <span>Blocked</span>
                </div>
                <div className={`mini-stat ${metrics.overdue > 0 ? 'warning' : ''}`}>
                  <strong>{metrics.overdue}</strong>
                  <span>Overdue</span>
                </div>
                <div className="mini-stat success">
                  <strong>{metrics.done}</strong>
                  <span>Done</span>
                </div>
              </div>
            </div>
          )}

          <div className="sync-pill">
            <div className="sync-pill-left">
              <span className={`sync-dot ${syncMode === 'cloud' ? 'cloud' : 'offline'}`} />
              <span>{syncMode === 'cloud' ? 'MongoDB Synced' : 'Offline Demo'}</span>
            </div>
            {syncMode !== 'cloud' && (
              <button type="button" className="link-btn" onClick={onReconnect} title="Retry server connection">
                <RefreshCw size={11} style={{ verticalAlign: '-2px', marginRight: 3 }} />
                Retry
              </button>
            )}
          </div>

          <button
            type="button"
            className="sidebar-profile-card"
            onClick={onOpenAuthModal}
            title="Switch account or manage session"
          >
            <span
              className="avatar-circle sm"
              style={{ background: user?.avatarColor || '#171717' }}
            >
              {user?.initials || 'U'}
            </span>
            <div className="sidebar-profile-meta">
              <strong>{user?.name || 'User'}</strong>
              <span>{user?.email || ''}</span>
            </div>
            <span className={`role-badge ${currentRole}`}>{currentRole}</span>
          </button>
        </div>
      </aside>
    </>
  )
}
