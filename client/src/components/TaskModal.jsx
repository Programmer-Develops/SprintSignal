import { useEffect, useState } from 'react'

export default function TaskModal({ modal, onClose, onSave, onDelete }) {
  const [title, setTitle] = useState(modal.card?.title || '')
  const [description, setDescription] = useState(modal.card?.description || '')
  const [label, setLabel] = useState(modal.card?.labels?.[0] || 'Development')
  const [due, setDue] = useState(modal.card?.due || '')
  const [error, setError] = useState('')

  useEffect(() => {
    function onKeyDown(event) {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onClose])

  function submit(event) {
    event.preventDefault()
    if (!title.trim()) {
      setError('Card title is required.')
      return
    }
    onSave({
      id: modal.card?.id || `card-${Date.now()}`,
      title: title.trim(),
      description: description.trim(),
      labels: [label],
      due: due.trim(),
      assignee: modal.card?.assignee || 'SP',
    })
  }

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className="task-modal" role="dialog" aria-modal="true" aria-labelledby="task-modal-title">
        <header>
          <div>
            <p className="eyebrow">{modal.mode === 'edit' ? 'Edit card' : 'New card'}</p>
            <h2 id="task-modal-title">{modal.mode === 'edit' ? 'Card details' : 'Add a card'}</h2>
          </div>
          <button type="button" onClick={onClose} aria-label="Close">×</button>
        </header>
        <form onSubmit={submit}>
          <label>Title<input autoFocus value={title} onChange={(event) => setTitle(event.target.value)} placeholder="What needs to be done?" /></label>
          <label>Description<textarea value={description} onChange={(event) => setDescription(event.target.value)} rows="4" placeholder="Add context for this card" /></label>
          <div className="form-row">
            <label>Label<select value={label} onChange={(event) => setLabel(event.target.value)}>
              <option>Development</option><option>Design</option><option>Research</option>
              <option>Planning</option><option>UX</option><option>Backend</option><option>Setup</option>
            </select></label>
            <label>Due date<input value={due} onChange={(event) => setDue(event.target.value)} placeholder="Jan 20" /></label>
          </div>
          {error && <p className="form-error" role="alert">{error}</p>}
          <footer>
            {modal.mode === 'edit' && <button className="delete-button" type="button" onClick={() => onDelete(modal.card.id)}>Delete</button>}
            <span></span>
            <button className="secondary-button" type="button" onClick={onClose}>Cancel</button>
            <button className="primary-button" type="submit">{modal.mode === 'edit' ? 'Save changes' : 'Add card'}</button>
          </footer>
        </form>
      </section>
    </div>
  )
}