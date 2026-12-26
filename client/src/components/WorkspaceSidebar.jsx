import { useState } from 'react'
import { Plus, RefreshCw, X } from 'lucide-react'
import { analyzeBoardRisks } from '../utils/riskEngine'

export default function WorkspaceSidebar({
  boards,
  activeBoardId,
  activeRisk,
  syncMode,
  canCreateBoard,
  isOpen,
  onCloseMobile,
  onSelectBoard,
  onCreateBoard,
  onReconnect,
}) {
  const [creating, setCreating] = useState(false)
  const [title, setTitle] = useState('')
  const [goal, setGoal] = useState('')
  const [submitting, setSubmitting] = useState(false)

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
          <div className="brand-lockup">
            <div className="brand-logo" aria-hidden="true">
              <i />
              <i />
              <i />
            </div>
            <div>
              <span className="brand-name">SprintSignal</span>
              <span className="brand-tag">Risk-Aware Kanban</span>
            </div>
          </div>
          {isOpen && (
            <button type="button" className="icon-btn sm" onClick={onCloseMobile} aria-label="Close sidebar">
              <X size={16} />
            </button>
          )}
        </div>

        <div className="sidebar-section">
          <div className="sidebar-section-header">
            <span>Sprint Boards ({boards.length})</span>
            {canCreateBoard && (
              <button
                type="button"
                className="icon-btn sm"
                title="Create new board"
                aria-label="Create new board"
                onClick={() => setCreating((v) => !v)}
              >
                <Plus size={15} />
              </button>
            )}
          </div>

          {creating && (
            <form className="inline-create-board" onSubmit={handleCreate}>
              <input
                autoFocus
                placeholder="Board name (e.g. Q2 API Migration)"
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

          <nav className="board-nav-list">
            {boards.map((board) => {
              const summary = board.riskSummary || analyzeBoardRisks(board).health
              const totalCards = board.lists.reduce((sum, l) => sum + (l.cards?.length || 0), 0)
              const active = board.id === activeBoardId
              return (
                <button
                  key={board.id}
                  type="button"
                  className={`board-nav-item ${active ? 'active' : ''}`}
                  onClick={() => {
                    onSelectBoard(board.id)
                    onCloseMobile()
                  }}
                >
                  <span className={`health-dot ${summary.status}`} title={`Health: ${summary.label}`} />
                  <div className="board-nav-meta">
                    <span className="board-nav-title">{board.title}</span>
                    <span className="board-nav-sub">
                      {totalCards} {totalCards === 1 ? 'card' : 'cards'} · {summary.label}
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
                <RefreshCw size={12} style={{ verticalAlign: '-2px', marginRight: 3 }} />
                Retry
              </button>
            )}
          </div>
        </div>
      </aside>
    </>
  )
}
