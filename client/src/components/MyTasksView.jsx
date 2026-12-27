import { useMemo, useState } from 'react'
import {
  AlertOctagon,
  ArrowUpRight,
  Calendar,
  CheckCircle2,
  Clock,
  Link2,
} from 'lucide-react'
import { analyzeBoardRisks, formatShortDue } from '../utils/riskEngine'

export default function MyTasksView({ boards, user, onJumpToCard }) {
  const [filterTab, setFilterTab] = useState('active') // 'active' | 'risk' | 'done' | 'all'

  const myItems = useMemo(() => {
    const email = (user?.email || '').toLowerCase()
    const items = []

    for (const board of boards) {
      const analysis = analyzeBoardRisks(board)
      for (const list of board.lists) {
        for (const card of list.cards) {
          if ((card.assigneeEmail || '').toLowerCase() !== email) continue
          const sig = analysis.cardSignals[card.id]
          items.push({
            boardId: board.id,
            boardTitle: board.title,
            listId: list.id,
            listTitle: list.title,
            stage: list.stage || 'active',
            card,
            signalMeta: sig,
          })
        }
      }
    }

    const levelRank = { critical: 0, warning: 1, healthy: 2, done: 3 }
    return items.sort(
      (a, b) =>
        (levelRank[a.signalMeta?.level] ?? 2) - (levelRank[b.signalMeta?.level] ?? 2),
    )
  }, [boards, user?.email])

  const filtered = useMemo(() => {
    return myItems.filter((item) => {
      if (filterTab === 'active') return item.stage !== 'done'
      if (filterTab === 'risk') {
        return item.signalMeta?.level === 'critical' || item.signalMeta?.level === 'warning'
      }
      if (filterTab === 'done') return item.stage === 'done'
      return true
    })
  }, [filterTab, myItems])

  const riskCount = myItems.filter(
    (i) => i.signalMeta?.level === 'critical' || i.signalMeta?.level === 'warning',
  ).length
  const activeCount = myItems.filter((i) => i.stage !== 'done').length
  const doneCount = myItems.filter((i) => i.stage === 'done').length

  return (
    <div className="subview-scroll">
      <div className="subview-container">
        <div className="subview-toolbar">
          <div className="signal-pills" role="tablist" aria-label="My task filters">
            <button
              type="button"
              role="tab"
              aria-selected={filterTab === 'active'}
              className={`signal-pill ${filterTab === 'active' ? 'active' : ''}`}
              onClick={() => setFilterTab('active')}
            >
              In Flight ({activeCount})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={filterTab === 'risk'}
              className={`signal-pill ${filterTab === 'risk' ? 'active' : ''}`}
              onClick={() => setFilterTab('risk')}
            >
              At Risk
              {riskCount > 0 && <span className="pill-num">{riskCount}</span>}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={filterTab === 'done'}
              className={`signal-pill ${filterTab === 'done' ? 'active' : ''}`}
              onClick={() => setFilterTab('done')}
            >
              Completed ({doneCount})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={filterTab === 'all'}
              className={`signal-pill ${filterTab === 'all' ? 'active' : ''}`}
              onClick={() => setFilterTab('all')}
            >
              All ({myItems.length})
            </button>
          </div>
          <span className="filter-summary">
            Assigned to {user?.name || 'you'} across {boards.length}{' '}
            {boards.length === 1 ? 'project' : 'projects'}
          </span>
        </div>

        {filtered.length === 0 ? (
          <div className="subview-empty">
            <CheckCircle2 size={20} color="var(--text-muted)" />
            <strong>No matching tasks</strong>
            <span>
              {myItems.length === 0
                ? 'No tasks are currently assigned to this user across your projects.'
                : 'Try switching to another filter above.'}
            </span>
          </div>
        ) : (
          <div className="task-table-card">
            {filtered.map((item) => {
              const level = item.signalMeta?.level || 'healthy'
              return (
                <button
                  key={`${item.boardId}-${item.card.id}`}
                  type="button"
                  className={`task-row-item risk-${level}`}
                  onClick={() => onJumpToCard(item.boardId, item.listId, item.card)}
                >
                  <div className="task-row-main">
                    <div className="task-row-top">
                      <span className="card-key">{item.card.key}</span>
                      <span className="task-row-title">{item.card.title}</span>
                      <span className={`priority-pill priority-${item.card.priority}`}>
                        {item.card.priority}
                      </span>
                    </div>
                    <div className="task-row-meta">
                      <span className="subview-project-tag">{item.boardTitle}</span>
                      <span className="subview-stage-tag">
                        <span className={`stage-dot ${item.stage}`} />
                        {item.listTitle}
                      </span>
                      {item.signalMeta?.signals?.slice(0, 2).map((sig) => (
                        <span key={sig.label} className={`signal-chip ${sig.severity}`}>
                          {sig.type === 'blocked' ? (
                            <AlertOctagon size={10} />
                          ) : sig.type === 'dependency' ? (
                            <Link2 size={10} />
                          ) : (
                            <Clock size={10} />
                          )}
                          {sig.label}
                        </span>
                      ))}
                    </div>
                  </div>
                  <div className="task-row-right">
                    {item.card.dueDate && (
                      <span
                        className={`card-meta-item ${
                          item.signalMeta?.daysOverdue > 0 ? 'overdue' : ''
                        }`}
                      >
                        <Calendar size={12} />
                        {formatShortDue(item.card.dueDate)}
                      </span>
                    )}
                    <ArrowUpRight size={15} color="var(--text-muted)" />
                  </div>
                </button>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
