import { useState } from 'react'
import { useDroppable } from '@dnd-kit/core'
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { AlertTriangle, MoreHorizontal, Plus, Trash2 } from 'lucide-react'
import TaskCard from './TaskCard'

export default function ListColumn({
  list,
  visibleCards,
  cardSignals,
  canEditCards,
  canManageLists,
  spotlightCardId,
  onAddCard,
  onOpenCard,
  onUpdateList,
  onDeleteList,
  registerCardRef,
}) {
  const { setNodeRef, isOver } = useDroppable({ id: list.id })
  const [menuOpen, setMenuOpen] = useState(false)
  const [titleDraft, setTitleDraft] = useState(list.title)
  const [stageDraft, setStageDraft] = useState(list.stage || 'active')
  const [wipDraft, setWipDraft] = useState(list.wipLimit ? String(list.wipLimit) : '')

  const totalCount = list.cards.length
  const wipBreached = Boolean(list.wipLimit && totalCount > list.wipLimit)

  async function saveListMeta(e) {
    e.preventDefault()
    if (!titleDraft.trim()) return
    await onUpdateList(list.id, {
      title: titleDraft.trim(),
      stage: stageDraft,
      wipLimit: wipDraft.trim() ? Number(wipDraft) : null,
    })
    setMenuOpen(false)
  }

  return (
    <section
      ref={setNodeRef}
      className={`list-column ${isOver ? 'is-over' : ''} ${wipBreached ? 'wip-breached' : ''}`}
      aria-label={`${list.title} column`}
    >
      <header className="list-header">
        <div className="list-header-title">
          <span className={`stage-dot ${list.stage || 'active'}`} />
          <h2>{list.title}</h2>
          <span
            className={`list-count-badge ${wipBreached ? 'breached' : ''}`}
            title={list.wipLimit ? `WIP limit: ${list.wipLimit}` : 'Cards in column'}
          >
            {list.wipLimit ? `${totalCount}/${list.wipLimit}` : totalCount}
          </span>
        </div>

        {canManageLists && (
          <button
            type="button"
            className="icon-btn sm"
            aria-label={`Configure ${list.title} list`}
            onClick={() => {
              setTitleDraft(list.title)
              setStageDraft(list.stage || 'active')
              setWipDraft(list.wipLimit ? String(list.wipLimit) : '')
              setMenuOpen((v) => !v)
            }}
          >
            <MoreHorizontal size={15} />
          </button>
        )}

        {menuOpen && canManageLists && (
          <form className="list-menu-popover" onSubmit={saveListMeta}>
            <label>
              Column title
              <input value={titleDraft} onChange={(e) => setTitleDraft(e.target.value)} maxLength={60} />
            </label>
            <label>
              Workflow stage (for Board Pulse)
              <select value={stageDraft} onChange={(e) => setStageDraft(e.target.value)}>
                <option value="backlog">Backlog</option>
                <option value="active">Active / In Progress</option>
                <option value="review">In Review / QA</option>
                <option value="done">Done / Shipped</option>
              </select>
            </label>
            <label>
              WIP limit (blank = none)
              <input
                type="number"
                min="1"
                max="20"
                placeholder="e.g. 3"
                value={wipDraft}
                onChange={(e) => setWipDraft(e.target.value)}
              />
            </label>
            <div className="list-menu-actions">
              <button
                type="button"
                className="btn btn-sm btn-danger"
                onClick={() => {
                  setMenuOpen(false)
                  onDeleteList(list.id)
                }}
              >
                <Trash2 size={12} />
                Delete
              </button>
              <div style={{ display: 'flex', gap: 6 }}>
                <button type="button" className="btn btn-sm btn-ghost" onClick={() => setMenuOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-sm btn-primary">
                  Save
                </button>
              </div>
            </div>
          </form>
        )}
      </header>

      {wipBreached && (
        <div className="wip-alert-strip">
          <AlertTriangle size={12} />
          WIP limit exceeded ({totalCount} of {list.wipLimit} max)
        </div>
      )}

      <div className="card-stack">
        <SortableContext items={visibleCards.map((c) => c.id)} strategy={verticalListSortingStrategy}>
          {visibleCards.map((card) => (
            <TaskCard
              key={card.id}
              card={card}
              signalMeta={cardSignals?.[card.id]}
              canDrag={canEditCards}
              isSpotlighted={spotlightCardId === card.id}
              onOpen={(selected) => onOpenCard(list.id, selected)}
              registerCardRef={registerCardRef}
            />
          ))}
        </SortableContext>
        {visibleCards.length === 0 && (
          <div className="empty-column-drop">
            {totalCount === 0
              ? canEditCards
                ? 'Drop a card here or add one below'
                : 'No cards in this column'
              : 'No cards match current filters'}
          </div>
        )}
      </div>

      {canEditCards && (
        <button type="button" className="add-card-trigger" onClick={() => onAddCard(list.id)}>
          <Plus size={14} />
          Add card
        </button>
      )}
    </section>
  )
}
