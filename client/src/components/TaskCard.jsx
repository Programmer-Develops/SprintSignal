import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import {
  AlertOctagon,
  AlertTriangle,
  Calendar,
  CheckSquare,
  Clock,
  Link2,
  MessageSquare,
  Sparkles,
} from 'lucide-react'
import { formatShortDue } from '../utils/riskEngine'

function SignalIcon({ type }) {
  if (type === 'blocked') return <AlertOctagon size={11} />
  if (type === 'overdue' || type === 'due_soon') return <Clock size={11} />
  if (type === 'dependency') return <Link2 size={11} />
  return <AlertTriangle size={11} />
}

export function TaskCardPreview({ card, signalMeta }) {
  const level = signalMeta?.level || 'healthy'
  const signals = signalMeta?.signals || []
  const checklistTotal = card.checklist?.length || 0
  const checklistDone = (card.checklist || []).filter((c) => c.done).length
  const commentCount = card.comments?.length || 0
  const showBlockerNote =
    level !== 'done' && (card.status === 'blocked' || card.status === 'at_risk') && card.blockerReason

  return (
    <div className="task-card-inner">
      <div className="card-top-row">
        <div className="card-key-group">
          <span className="card-key">{card.key || 'TASK'}</span>
          <span className={`priority-pill priority-${card.priority || 'medium'}`}>
            {card.priority || 'medium'}
          </span>
        </div>
        {card.labels?.length > 0 && (
          <div className="card-labels">
            {card.labels.slice(0, 2).map((lbl) => (
              <span key={lbl} className="tag-chip">
                {lbl}
              </span>
            ))}
          </div>
        )}
      </div>

      <h3 className="card-title">{card.title}</h3>

      {signals.length > 0 && (
        <div className="card-signal-badges">
          {signals.slice(0, 3).map((sig) => (
            <span key={`${sig.type}-${sig.label}`} className={`signal-chip ${sig.severity}`} title={sig.detail}>
              <SignalIcon type={sig.type} />
              {sig.label}
            </span>
          ))}
        </div>
      )}

      {showBlockerNote && (
        <div className={`card-blocker-note ${card.status === 'at_risk' ? 'warning-note' : ''}`}>
          <span>{card.blockerReason}</span>
        </div>
      )}

      <div className="card-footer-row">
        <div className="card-meta-icons">
          {card.dueDate && (
            <span className={`card-meta-item ${signalMeta?.daysOverdue > 0 ? 'overdue' : ''}`}>
              <Calendar size={11} />
              {formatShortDue(card.dueDate)}
            </span>
          )}
          {checklistTotal > 0 && (
            <span className="card-meta-item">
              <CheckSquare size={11} />
              {checklistDone}/{checklistTotal}
            </span>
          )}
          {commentCount > 0 && (
            <span className="card-meta-item">
              <MessageSquare size={11} />
              {commentCount}
            </span>
          )}
        </div>
        {card.assigneeInitials ? (
          <span
            className="avatar-circle sm"
            style={{ background: card.assigneeColor || '#475569' }}
            title={card.assigneeName || card.assigneeEmail}
          >
            {card.assigneeInitials}
          </span>
        ) : (
          <span
            className="avatar-circle sm"
            style={{ background: 'var(--bg-subtle)', color: 'var(--text-muted)', border: '1px dashed var(--border-strong)' }}
            title="Unassigned"
          >
            ?
          </span>
        )}
      </div>
    </div>
  )
}

export default function TaskCard({
  card,
  signalMeta,
  canDrag,
  isSpotlighted,
  onOpen,
  registerCardRef,
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: card.id,
    disabled: !canDrag,
  })

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  }

  const level = signalMeta?.level || 'healthy'

  function assignRefs(node) {
    setNodeRef(node)
    if (registerCardRef) registerCardRef(card.id, node)
  }

  return (
    <article
      ref={assignRefs}
      style={style}
      className={`task-card risk-${level} ${isDragging ? 'is-dragging' : ''} ${
        isSpotlighted ? 'is-spotlighted' : ''
      }`}
      data-card-id={card.id}
      {...(canDrag ? { ...attributes, ...listeners } : {})}
    >
      {isSpotlighted && (
        <div className="spotlight-ribbon">
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
            <Sparkles size={11} />
            Cited by Board Pulse
          </span>
          <span>Click to inspect</span>
        </div>
      )}
      <button
        type="button"
        className="task-card-inner"
        onClick={() => onOpen(card)}
        aria-label={`Open card ${card.key}: ${card.title}`}
      >
        <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div className="card-top-row">
            <div className="card-key-group">
              <span className="card-key">{card.key || 'TASK'}</span>
              <span className={`priority-pill priority-${card.priority || 'medium'}`}>
                {card.priority || 'medium'}
              </span>
            </div>
            {card.labels?.length > 0 && (
              <div className="card-labels">
                {card.labels.slice(0, 2).map((lbl) => (
                  <span key={lbl} className="tag-chip">
                    {lbl}
                  </span>
                ))}
              </div>
            )}
          </div>

          <h3 className="card-title">{card.title}</h3>

          {signalMeta?.signals?.length > 0 && (
            <div className="card-signal-badges">
              {signalMeta.signals.slice(0, 3).map((sig) => (
                <span key={`${sig.type}-${sig.label}`} className={`signal-chip ${sig.severity}`} title={sig.detail}>
                  <SignalIcon type={sig.type} />
                  {sig.label}
                </span>
              ))}
            </div>
          )}

          {level !== 'done' && (card.status === 'blocked' || card.status === 'at_risk') && card.blockerReason && (
            <div className={`card-blocker-note ${card.status === 'at_risk' ? 'warning-note' : ''}`}>
              <span>{card.blockerReason}</span>
            </div>
          )}

          <div className="card-footer-row">
            <div className="card-meta-icons">
              {card.dueDate && (
                <span className={`card-meta-item ${signalMeta?.daysOverdue > 0 ? 'overdue' : ''}`}>
                  <Calendar size={11} />
                  {formatShortDue(card.dueDate)}
                </span>
              )}
              {(card.checklist?.length || 0) > 0 && (
                <span className="card-meta-item">
                  <CheckSquare size={11} />
                  {card.checklist.filter((c) => c.done).length}/{card.checklist.length}
                </span>
              )}
              {(card.comments?.length || 0) > 0 && (
                <span className="card-meta-item">
                  <MessageSquare size={11} />
                  {card.comments.length}
                </span>
              )}
            </div>
            {card.assigneeInitials ? (
              <span
                className="avatar-circle sm"
                style={{ background: card.assigneeColor || '#475569' }}
                title={card.assigneeName || card.assigneeEmail}
              >
                {card.assigneeInitials}
              </span>
            ) : (
              <span
                className="avatar-circle sm"
                style={{
                  background: 'var(--bg-subtle)',
                  color: 'var(--text-muted)',
                  border: '1px dashed var(--border-strong)',
                }}
                title="Unassigned"
              >
                ?
              </span>
            )}
          </div>
        </div>
      </button>
    </article>
  )
}
