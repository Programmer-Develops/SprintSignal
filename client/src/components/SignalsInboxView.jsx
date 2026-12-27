import { useMemo, useState } from 'react'
import {
  Activity,
  AlertOctagon,
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  History,
} from 'lucide-react'
import { analyzeBoardRisks, formatRelativeTime } from '../utils/riskEngine'

export default function SignalsInboxView({ boards, onOpenBoard, onJumpToCard }) {
  const [tab, setTab] = useState('signals') // 'signals' | 'activity'

  const { alerts, activityItems } = useMemo(() => {
    const collectedAlerts = []
    const collectedActivity = []

    for (const board of boards) {
      const analysis = analyzeBoardRisks(board)

      for (const item of analysis.blockedCards) {
        collectedAlerts.push({
          id: `alert-blk-${board.id}-${item.card.id}`,
          severity: 'critical',
          category: 'Blocked',
          boardId: board.id,
          boardTitle: board.title,
          listId: item.listId,
          card: item.card,
          title: `${item.card.key} is blocked in ${item.listTitle}`,
          detail: item.reason,
        })
      }

      for (const item of analysis.overdueCards) {
        if (analysis.blockedCards.some((b) => b.card.id === item.card.id)) continue
        collectedAlerts.push({
          id: `alert-ovd-${board.id}-${item.card.id}`,
          severity: item.daysOverdue >= 2 ? 'critical' : 'warning',
          category: `Overdue ${item.daysOverdue}d`,
          boardId: board.id,
          boardTitle: board.title,
          listId: item.listId,
          card: item.card,
          title: `${item.card.key} missed deadline (${item.card.dueDate})`,
          detail: `${item.card.title} is still in ${item.listTitle}.`,
        })
      }

      for (const item of analysis.stalledCards) {
        if (
          analysis.blockedCards.some((b) => b.card.id === item.card.id) ||
          analysis.overdueCards.some((o) => o.card.id === item.card.id)
        ) {
          continue
        }
        collectedAlerts.push({
          id: `alert-stl-${board.id}-${item.card.id}`,
          severity: 'warning',
          category: `Stalled ${item.stalledDays}d`,
          boardId: board.id,
          boardTitle: board.title,
          listId: item.listId,
          card: item.card,
          title: `${item.card.key} stalled in ${item.listTitle}`,
          detail: `No updates recorded for ${item.stalledDays} days.`,
        })
      }

      for (const breach of analysis.wipBreaches) {
        collectedAlerts.push({
          id: `alert-wip-${board.id}-${breach.listId}`,
          severity: 'warning',
          category: 'WIP Breach',
          boardId: board.id,
          boardTitle: board.title,
          listId: breach.listId,
          card: null,
          title: `${breach.listTitle} exceeds WIP cap (${breach.count}/${breach.limit})`,
          detail: `Reduce concurrent work in ${board.title} to restore flow.`,
        })
      }

      for (const act of board.activity || []) {
        collectedActivity.push({
          ...act,
          boardId: board.id,
          boardTitle: board.title,
        })
      }
    }

    const sevRank = { critical: 0, warning: 1 }
    collectedAlerts.sort((a, b) => (sevRank[a.severity] ?? 2) - (sevRank[b.severity] ?? 2))
    collectedActivity.sort(
      (a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime(),
    )

    return { alerts: collectedAlerts, activityItems: collectedActivity.slice(0, 30) }
  }, [boards])

  return (
    <div className="subview-scroll">
      <div className="subview-container">
        <div className="subview-toolbar">
          <div className="signal-pills" role="tablist" aria-label="Inbox sections">
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'signals'}
              className={`signal-pill ${tab === 'signals' ? 'active' : ''}`}
              onClick={() => setTab('signals')}
            >
              <Activity size={12} />
              Risk Signals
              {alerts.length > 0 && <span className="pill-num">{alerts.length}</span>}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'activity'}
              className={`signal-pill ${tab === 'activity' ? 'active' : ''}`}
              onClick={() => setTab('activity')}
            >
              <History size={12} />
              Audit Activity ({activityItems.length})
            </button>
          </div>
          <span className="filter-summary">
            Live across {boards.length} {boards.length === 1 ? 'project' : 'projects'}
          </span>
        </div>

        {tab === 'signals' ? (
          alerts.length === 0 ? (
            <div className="subview-empty">
              <CheckCircle2 size={20} color="var(--success)" />
              <strong>All sprints are clear</strong>
              <span>No active blockers, overdue deadlines, stalled tasks, or WIP breaches.</span>
            </div>
          ) : (
            <div className="task-table-card">
              {alerts.map((alert) => (
                <button
                  key={alert.id}
                  type="button"
                  className={`task-row-item risk-${alert.severity}`}
                  onClick={() =>
                    alert.card
                      ? onJumpToCard(alert.boardId, alert.listId, alert.card)
                      : onOpenBoard(alert.boardId)
                  }
                >
                  <div className="task-row-main">
                    <div className="task-row-top">
                      <span className={`signal-chip ${alert.severity}`}>
                        {alert.severity === 'critical' ? (
                          <AlertOctagon size={10} />
                        ) : (
                          <AlertTriangle size={10} />
                        )}
                        {alert.category}
                      </span>
                      <span className="task-row-title">{alert.title}</span>
                    </div>
                    <div className="task-row-meta">
                      <span className="subview-project-tag">{alert.boardTitle}</span>
                      <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                        {alert.detail}
                      </span>
                    </div>
                  </div>
                  <div className="task-row-right">
                    <span className="subview-action-hint">
                      {alert.card ? 'Inspect card' : 'Open board'}
                    </span>
                    <ArrowUpRight size={15} color="var(--text-muted)" />
                  </div>
                </button>
              ))}
            </div>
          )
        ) : activityItems.length === 0 ? (
          <div className="subview-empty">
            <Clock size={20} color="var(--text-muted)" />
            <strong>No recorded audit activity yet</strong>
            <span>Card moves, blocker updates, and role changes appear here automatically.</span>
          </div>
        ) : (
          <div className="task-table-card">
            {activityItems.map((act) => (
              <div key={`${act.boardId}-${act.id}`} className="activity-feed-row">
                <div className="activity-feed-main">
                  <span>
                    <strong>{act.actorName}</strong>{' '}
                    <span className={`role-badge ${act.actorRole}`} style={{ margin: '0 4px' }}>
                      {act.actorRole}
                    </span>{' '}
                    {act.action} <strong>{act.target}</strong>
                  </span>
                  <span className="subview-project-tag">{act.boardTitle}</span>
                </div>
                <span className="activity-feed-time">{formatRelativeTime(act.createdAt)}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
