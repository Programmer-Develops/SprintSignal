import { useEffect, useState } from 'react'
import { Settings, Trash2, X } from 'lucide-react'

export default function BoardSettingsModal({
  board,
  canDelete,
  onClose,
  onSave,
  onDelete,
}) {
  const [title, setTitle] = useState(board.title || '')
  const [sprintGoal, setSprintGoal] = useState(board.sprintGoal || '')
  const [description, setDescription] = useState(board.description || '')
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    function onKeyDown(e) {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onClose])

  async function handleSubmit(e) {
    e.preventDefault()
    if (!title.trim()) return
    setSaving(true)
    const ok = await onSave({
      title: title.trim(),
      sprintGoal: sprintGoal.trim(),
      description: description.trim(),
    })
    setSaving(false)
    if (ok) onClose()
  }

  return (
    <div
      className="overlay-backdrop centered"
      role="presentation"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <section className="dialog-modal compact" role="dialog" aria-modal="true" aria-labelledby="board-settings-title">
        <header className="dialog-header">
          <div>
            <h2 id="board-settings-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Settings size={17} color="var(--accent)" />
              Board Settings
            </h2>
            <p>Owner controls for sprint metadata and lifecycle.</p>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </header>

        <form className="dialog-body" id="board-settings-form" onSubmit={handleSubmit}>
          <div className="form-field">
            <label htmlFor="settings-board-title">Board Title</label>
            <input
              id="settings-board-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={100}
              required
            />
          </div>

          <div className="form-field">
            <label htmlFor="settings-sprint-goal">Sprint Goal (shared with AI Board Pulse)</label>
            <input
              id="settings-sprint-goal"
              value={sprintGoal}
              onChange={(e) => setSprintGoal(e.target.value)}
              maxLength={240}
              placeholder="e.g. Ship checkout v2 & zero P0 blockers by Friday"
            />
          </div>

          <div className="form-field">
            <label htmlFor="settings-board-desc">Description</label>
            <textarea
              id="settings-board-desc"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              maxLength={300}
            />
          </div>

          {canDelete && (
            <div
              style={{
                padding: 12,
                borderRadius: 'var(--radius-md)',
                border: '1px solid var(--danger-border)',
                background: 'var(--danger-bg)',
                display: 'flex',
                flexDirection: 'column',
                gap: 8,
              }}
            >
              <strong style={{ fontSize: 12.5, color: 'var(--danger-text)' }}>Danger Zone</strong>
              {!confirmDelete ? (
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                  <span style={{ fontSize: 12, color: 'var(--danger-text)' }}>
                    Permanently delete this board and all its cards.
                  </span>
                  <button
                    type="button"
                    className="btn btn-sm btn-danger"
                    onClick={() => setConfirmDelete(true)}
                  >
                    <Trash2 size={13} />
                    Delete Board
                  </button>
                </div>
              ) : (
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                  <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--danger-text)' }}>
                    Confirm permanent deletion?
                  </span>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button
                      type="button"
                      className="btn btn-sm btn-secondary"
                      onClick={() => setConfirmDelete(false)}
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm btn-danger"
                      onClick={async () => {
                        const ok = await onDelete(board.id)
                        if (ok) onClose()
                      }}
                    >
                      Yes, Delete
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </form>

        <footer className="dialog-footer">
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" form="board-settings-form" className="btn btn-primary" disabled={saving || !title.trim()}>
            {saving ? 'Saving...' : 'Save Settings'}
          </button>
        </footer>
      </section>
    </div>
  )
}
