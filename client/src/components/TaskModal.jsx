import { useEffect, useState } from 'react'
import {
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  Link2,
  Plus,
  Send,
  Trash2,
  X,
} from 'lucide-react'
import { formatRelativeTime } from '../utils/riskEngine'

const AVAILABLE_LABELS = ['Backend', 'Frontend', 'Design', 'Payments', 'Security', 'Infra', 'QA', 'Planning']

export default function TaskModal({
  modal,
  board,
  signalMeta,
  canEdit,
  onClose,
  onCreate,
  onUpdate,
  onDelete,
  onAddComment,
}) {
  const isEdit = modal.mode === 'edit'
  const card = modal.card || null

  const [title, setTitle] = useState(card?.title || '')
  const [description, setDescription] = useState(card?.description || '')
  const [targetListId, setTargetListId] = useState(modal.listId || board.lists[0]?.id || '')
  const [priority, setPriority] = useState(card?.priority || 'medium')
  const [labels, setLabels] = useState(card?.labels || ['Backend'])
  const [dueDate, setDueDate] = useState(card?.dueDate || '')
  const [assigneeEmail, setAssigneeEmail] = useState(card?.assigneeEmail || '')
  const [status, setStatus] = useState(card?.status || 'on_track')
  const [blockerReason, setBlockerReason] = useState(card?.blockerReason || '')
  const [blockedByCardIds, setBlockedByCardIds] = useState(card?.blockedByCardIds || [])
  const [checklist, setChecklist] = useState(card?.checklist || [])
  const [newCheckText, setNewCheckText] = useState('')
  const [commentText, setCommentText] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  // Sync live comments when board updates
  const liveCard = isEdit
    ? board.lists.flatMap((l) => l.cards).find((c) => c.id === card?.id) || card
    : null

  useEffect(() => {
    function onKeyDown(e) {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onClose])

  const otherCards = board.lists
    .flatMap((list) =>
      list.cards.map((item) => ({
        id: item.id,
        key: item.key,
        title: item.title,
        stage: list.stage,
      })),
    )
    .filter((item) => item.id !== card?.id)

  function toggleLabel(lbl) {
    if (!canEdit) return
    setLabels((prev) =>
      prev.includes(lbl) ? prev.filter((item) => item !== lbl) : [...prev, lbl].slice(0, 4),
    )
  }

  function toggleDependency(depId) {
    if (!canEdit) return
    setBlockedByCardIds((prev) =>
      prev.includes(depId) ? prev.filter((id) => id !== depId) : [...prev, depId],
    )
  }

  function addChecklistItem() {
    if (!canEdit || !newCheckText.trim()) return
    setChecklist((prev) => [
      ...prev,
      { id: `chk-${Date.now()}`, text: newCheckText.trim(), done: false },
    ])
    setNewCheckText('')
  }

  function toggleChecklistItem(id) {
    if (!canEdit) return
    setChecklist((prev) => prev.map((item) => (item.id === id ? { ...item, done: !item.done } : item)))
  }

  function removeChecklistItem(id) {
    if (!canEdit) return
    setChecklist((prev) => prev.filter((item) => item.id !== id))
  }

  async function handleSubmit(e) {
    e.preventDefault()
    if (!canEdit) return
    if (!title.trim()) {
      setError('Card title is required.')
      return
    }
    if (status === 'blocked' && !blockerReason.trim()) {
      setError('Add a short blocker reason so Board Pulse can tell the team why this is blocked.')
      return
    }

    setSaving(true)
    setError('')
    const payload = {
      title: title.trim(),
      description: description.trim(),
      priority,
      labels,
      dueDate,
      assigneeEmail,
      status,
      blockerReason: blockerReason.trim(),
      blockedByCardIds,
      checklist,
      targetListId,
    }

    const ok = isEdit ? await onUpdate(card.id, payload) : await onCreate(targetListId, payload)
    setSaving(false)
    if (ok) onClose()
  }

  async function handlePostComment(e) {
    e.preventDefault()
    if (!canEdit || !isEdit || !commentText.trim()) return
    const ok = await onAddComment(card.id, commentText.trim())
    if (ok) setCommentText('')
  }

  return (
    <div
      className="overlay-backdrop"
      role="presentation"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <section className="card-drawer" role="dialog" aria-modal="true" aria-labelledby="card-drawer-title">
        <header className="drawer-header">
          <div className="drawer-header-meta">
            <span className="card-key" style={{ fontSize: 13 }}>
              {isEdit ? card.key : 'NEW TASK'}
            </span>
            <h2 id="card-drawer-title" style={{ margin: 0, fontSize: 16, fontWeight: 800 }}>
              {isEdit ? (canEdit ? 'Card Details' : 'Inspect Card (Read-Only)') : 'Create Sprint Card'}
            </h2>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close card drawer">
            <X size={18} />
          </button>
        </header>

        <form className="drawer-body" id="card-drawer-form" onSubmit={handleSubmit}>
          {isEdit && signalMeta?.signals?.length > 0 && (
            <div className="card-signal-badges">
              {signalMeta.signals.map((sig) => (
                <span key={`${sig.type}-${sig.label}`} className={`signal-chip ${sig.severity}`}>
                  {sig.label} — {sig.detail}
                </span>
              ))}
            </div>
          )}

          <div className="form-field">
            <label htmlFor="card-title-input">Title</label>
            <input
              id="card-title-input"
              autoFocus={!isEdit}
              disabled={!canEdit}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="What needs to ship?"
              maxLength={200}
            />
          </div>

          <div className="form-field">
            <span className="field-label">Health & Risk Signal</span>
            <div className="status-selector">
              <button
                type="button"
                disabled={!canEdit}
                className={`status-option on_track ${status === 'on_track' ? 'active' : ''}`}
                onClick={() => setStatus('on_track')}
              >
                <CheckCircle2 size={14} />
                On Track
              </button>
              <button
                type="button"
                disabled={!canEdit}
                className={`status-option at_risk ${status === 'at_risk' ? 'active' : ''}`}
                onClick={() => setStatus('at_risk')}
              >
                <AlertTriangle size={14} />
                At Risk
              </button>
              <button
                type="button"
                disabled={!canEdit}
                className={`status-option blocked ${status === 'blocked' ? 'active' : ''}`}
                onClick={() => setStatus('blocked')}
              >
                <AlertOctagon size={14} />
                Blocked
              </button>
            </div>
          </div>

          {(status === 'blocked' || status === 'at_risk' || blockerReason) && (
            <div className="form-field">
              <label htmlFor="card-blocker-reason">
                {status === 'blocked' ? 'Why is this blocked? (Required for Board Pulse)' : 'Risk note'}
              </label>
              <input
                id="card-blocker-reason"
                disabled={!canEdit}
                value={blockerReason}
                onChange={(e) => setBlockerReason(e.target.value)}
                placeholder="e.g. Waiting on DevOps to rotate Stripe webhook secret"
                maxLength={500}
              />
            </div>
          )}

          <div className="form-grid-3">
            <div className="form-field">
              <label htmlFor="card-column-select">Column</label>
              <select
                id="card-column-select"
                disabled={!canEdit}
                value={targetListId}
                onChange={(e) => setTargetListId(e.target.value)}
              >
                {board.lists.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.title}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-field">
              <label htmlFor="card-priority-select">Priority</label>
              <select
                id="card-priority-select"
                disabled={!canEdit}
                value={priority}
                onChange={(e) => setPriority(e.target.value)}
              >
                <option value="urgent">Urgent</option>
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
              </select>
            </div>

            <div className="form-field">
              <label htmlFor="card-due-input">Due Date</label>
              <input
                id="card-due-input"
                type="date"
                disabled={!canEdit}
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
              />
            </div>
          </div>

          <div className="form-field">
            <label htmlFor="card-assignee-select">Assignee</label>
            <select
              id="card-assignee-select"
              disabled={!canEdit}
              value={assigneeEmail}
              onChange={(e) => setAssigneeEmail(e.target.value)}
            >
              <option value="">Unassigned</option>
              {board.members.map((member) => (
                <option key={member.email} value={member.email}>
                  {member.name} ({member.role})
                </option>
              ))}
            </select>
          </div>

          <div className="form-field">
            <label htmlFor="card-desc-input">Description</label>
            <textarea
              id="card-desc-input"
              rows={3}
              disabled={!canEdit}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Acceptance criteria, technical context, or links..."
            />
          </div>

          <div className="form-field">
            <span className="field-label">Labels</span>
            <div className="label-picker">
              {AVAILABLE_LABELS.map((lbl) => (
                <button
                  key={lbl}
                  type="button"
                  disabled={!canEdit}
                  className={`label-toggle ${labels.includes(lbl) ? 'selected' : ''}`}
                  onClick={() => toggleLabel(lbl)}
                >
                  {lbl}
                </button>
              ))}
            </div>
          </div>

          {otherCards.length > 0 && (
            <div className="form-field">
              <span className="field-label">
                <Link2 size={12} style={{ verticalAlign: '-2px', marginRight: 4 }} />
                Blocked By (Dependencies)
              </span>
              <div className="dep-list">
                {otherCards.map((dep) => {
                  const selected = blockedByCardIds.includes(dep.id)
                  return (
                    <button
                      key={dep.id}
                      type="button"
                      disabled={!canEdit}
                      className={`dep-toggle ${selected ? 'selected' : ''}`}
                      onClick={() => toggleDependency(dep.id)}
                    >
                      <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 700 }}>{dep.key}</span>
                      <span>{dep.title.slice(0, 52)}{dep.title.length > 52 ? '…' : ''}</span>
                    </button>
                  )
                })}
              </div>
            </div>
          )}

          <div className="form-field">
            <span className="field-label">
              Subtasks ({checklist.filter((i) => i.done).length}/{checklist.length})
            </span>
            <div className="checklist-items">
              {checklist.map((item) => (
                <div key={item.id} className={`checklist-row ${item.done ? 'done' : ''}`}>
                  <input
                    type="checkbox"
                    checked={item.done}
                    disabled={!canEdit}
                    onChange={() => toggleChecklistItem(item.id)}
                  />
                  <span>{item.text}</span>
                  {canEdit && (
                    <button
                      type="button"
                      className="icon-btn sm"
                      onClick={() => removeChecklistItem(item.id)}
                      aria-label="Remove subtask"
                    >
                      <X size={13} />
                    </button>
                  )}
                </div>
              ))}
            </div>
            {canEdit && (
              <div className="checklist-add-row">
                <input
                  value={newCheckText}
                  onChange={(e) => setNewCheckText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault()
                      addChecklistItem()
                    }
                  }}
                  placeholder="Add a subtask..."
                />
                <button type="button" className="btn btn-secondary" onClick={addChecklistItem}>
                  <Plus size={14} />
                  Add
                </button>
              </div>
            )}
          </div>

          {isEdit && (
            <div className="form-field">
              <span className="field-label">Stand-Up Notes ({liveCard?.comments?.length || 0})</span>
              <div className="comments-list">
                {(liveCard?.comments || []).map((c) => (
                  <div key={c.id} className="comment-bubble">
                    <div className="comment-head">
                      <span className="comment-author">
                        <span className="avatar-circle sm" style={{ background: '#475569' }}>
                          {c.authorInitials}
                        </span>
                        {c.authorName}
                        <span className={`role-badge ${c.authorRole}`}>{c.authorRole}</span>
                      </span>
                      <span className="comment-time">{formatRelativeTime(c.createdAt)}</span>
                    </div>
                    <p>{c.text}</p>
                  </div>
                ))}
                {(liveCard?.comments || []).length === 0 && (
                  <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                    No stand-up notes yet.
                  </span>
                )}
              </div>
              {canEdit && (
                <div className="checklist-add-row" style={{ marginTop: 4 }}>
                  <input
                    value={commentText}
                    onChange={(e) => setCommentText(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault()
                        handlePostComment(e)
                      }
                    }}
                    placeholder="Add a quick status update or handoff note..."
                  />
                  <button
                    type="button"
                    className="btn btn-secondary"
                    disabled={!commentText.trim()}
                    onClick={handlePostComment}
                  >
                    <Send size={13} />
                    Post
                  </button>
                </div>
              )}
            </div>
          )}

          {error && (
            <div className="form-error-banner" role="alert">
              {error}
            </div>
          )}
        </form>

        <footer className="drawer-footer">
          <div>
            {isEdit && canEdit && (
              <button
                type="button"
                className="btn btn-danger"
                onClick={async () => {
                  const ok = await onDelete(card.id)
                  if (ok) onClose()
                }}
              >
                <Trash2 size={14} />
                Delete
              </button>
            )}
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              {canEdit ? 'Cancel' : 'Close'}
            </button>
            {canEdit && (
              <button type="submit" form="card-drawer-form" className="btn btn-primary" disabled={saving}>
                {saving ? 'Saving...' : isEdit ? 'Save changes' : 'Create card'}
              </button>
            )}
          </div>
        </footer>
      </section>
    </div>
  )
}
