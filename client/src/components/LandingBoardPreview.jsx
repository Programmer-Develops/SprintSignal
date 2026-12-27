import { useMemo, useState } from 'react'
import {
  Activity,
  AlertOctagon,
  AlertTriangle,
  ArrowRight,
  Calendar,
  CheckCircle2,
  Clock,
  Crosshair,
  Link2,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { createOfflineSeedBoards } from '../utils/seedData'
import { analyzeBoardRisks, buildLocalPulse, formatShortDue } from '../utils/riskEngine'

/**
 * Interactive Landing Board Preview
 *
 * Uses the actual SprintSignal Risk Engine and real seeded sprint data
 * so visitors can click grounded Board Pulse citations and watch cards
 * spotlight directly on the Kanban board before launching the app.
 */
export default function LandingBoardPreview() {
  const { board, analysis, pulse } = useMemo(() => {
    const seeded = createOfflineSeedBoards()[0]
    const risk = analyzeBoardRisks(seeded)
    const generated = buildLocalPulse(seeded)
    return { board: seeded, analysis: risk, pulse: generated }
  }, [])

  const [spotlightId, setSpotlightId] = useState('card-ss-103')

  // Display In Progress, In Review, and Done side-by-side beside the live Pulse pane
  const previewLists = board.lists.filter((l) => l.stage !== 'backlog')

  return (
    <div className="preview-window" aria-label="Interactive SprintSignal workspace preview">
      <div className="preview-topbar">
        <div className="preview-topbar-left">
          <span className="preview-board-name">{board.title}</span>
          <span className={`health-chip ${analysis.health.status}`}>
            <span className="mono-score">{analysis.health.score}/100</span>
            <span>{analysis.health.label}</span>
          </span>
        </div>
        <div className="preview-topbar-right">
          <span className="role-badge owner">Owner</span>
          <Link to="/app" className="preview-open-link">
            Open live workspace
            <ArrowRight size={13} />
          </Link>
        </div>
      </div>

      <div className="preview-split">
        <div className="preview-columns">
          {previewLists.map((list) => {
            const wipBreached = Boolean(list.wipLimit && list.cards.length > list.wipLimit)
            const visibleCards = list.cards.slice(0, list.stage === 'active' ? 3 : 2)
            return (
              <div key={list.id} className={`preview-col ${wipBreached ? 'wip-breached' : ''}`}>
                <div className="preview-col-head">
                  <div className="preview-col-title">
                    <span className={`stage-dot ${list.stage}`} />
                    <span>{list.title}</span>
                  </div>
                  <span className={`list-count-badge ${wipBreached ? 'breached' : ''}`}>
                    {list.wipLimit ? `${list.cards.length}/${list.wipLimit}` : list.cards.length}
                  </span>
                </div>

                {wipBreached && (
                  <div className="preview-wip-note">
                    <AlertTriangle size={11} />
                    WIP limit exceeded ({list.cards.length}/{list.wipLimit})
                  </div>
                )}

                <div className="preview-card-list">
                  {visibleCards.map((card) => {
                    const sig = analysis.cardSignals[card.id]
                    const isFocused = spotlightId === card.id
                    return (
                      <button
                        key={card.id}
                        type="button"
                        onClick={() => setSpotlightId(card.id)}
                        className={`preview-card risk-${sig?.level || 'healthy'} ${
                          isFocused ? 'is-focused' : ''
                        }`}
                      >
                        <div className="preview-card-top">
                          <span className="card-key">{card.key}</span>
                          <span className={`priority-pill priority-${card.priority}`}>
                            {card.priority}
                          </span>
                        </div>
                        <div className="preview-card-title">{card.title}</div>
                        {sig?.signals?.length > 0 && (
                          <div className="card-signal-badges">
                            {sig.signals.slice(0, 2).map((s) => (
                              <span key={s.label} className={`signal-chip ${s.severity}`}>
                                {s.type === 'blocked' ? (
                                  <AlertOctagon size={10} />
                                ) : s.type === 'dependency' ? (
                                  <Link2 size={10} />
                                ) : (
                                  <Clock size={10} />
                                )}
                                {s.label}
                              </span>
                            ))}
                          </div>
                        )}
                        <div className="preview-card-foot">
                          <span className={sig?.daysOverdue > 0 ? 'overdue-text' : ''}>
                            <Calendar size={10} />
                            {formatShortDue(card.dueDate)}
                          </span>
                          <span
                            className="avatar-circle sm"
                            style={{ background: card.assigneeColor || '#171717' }}
                          >
                            {card.assigneeInitials}
                          </span>
                        </div>
                      </button>
                    )
                  })}
                </div>
              </div>
            )
          })}
        </div>

        <aside className="preview-pulse" aria-label="Board Pulse live preview">
          <div className="preview-pulse-head">
            <span className="preview-pulse-title">
              <Activity size={14} color="var(--signal)" />
              Board Pulse
            </span>
            <span className="preview-pulse-tag">Grounded</span>
          </div>

          <p className="preview-pulse-hint">
            Click a cited task below to spotlight it on the board.
          </p>

          <div className="preview-pulse-block">
            <span className="preview-pulse-label">
              <AlertOctagon size={11} color="var(--signal)" />
              Blocked & at risk
            </span>
            {pulse.risks.slice(0, 2).map((risk) => (
              <div key={risk.id} className="preview-pulse-item critical">
                <strong>{risk.title}</strong>
                <p>{risk.why}</p>
                <div className="preview-chips">
                  {risk.cardIds.slice(0, 2).map((id) => {
                    const card = pulse.cardLookup[id]
                    if (!card) return null
                    return (
                      <button
                        key={id}
                        type="button"
                        className={`preview-cite-chip ${spotlightId === id ? 'active' : ''}`}
                        onClick={() => setSpotlightId(id)}
                      >
                        <Crosshair size={10} />
                        <span>{card.key}</span>
                      </button>
                    )
                  })}
                </div>
              </div>
            ))}
          </div>

          <div className="preview-pulse-block">
            <span className="preview-pulse-label">
              <CheckCircle2 size={11} color="var(--success)" />
              Completed
            </span>
            {pulse.done.slice(0, 1).map((item) => (
              <div key={item.id} className="preview-pulse-item">
                <strong>{item.summary}</strong>
                <p>{item.detail}</p>
              </div>
            ))}
          </div>
        </aside>
      </div>
    </div>
  )
}
