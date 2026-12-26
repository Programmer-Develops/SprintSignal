import { useDroppable } from '@dnd-kit/core'
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable'
import TaskCard from './TaskCard'

export default function ListColumn({ list, onAddCard, onEditCard }) {
  const { setNodeRef, isOver } = useDroppable({ id: list.id })

  return (
    <section ref={setNodeRef} className={`list-column ${isOver ? 'list-over' : ''}`}>
      <header className="list-header">
        <h2>{list.title}<span>{list.cards.length}</span></h2>
        <button type="button" aria-label={`More options for ${list.title}`}>•••</button>
      </header>
      <div className="card-list">
        <SortableContext items={list.cards.map((card) => card.id)} strategy={verticalListSortingStrategy}>
          {list.cards.map((card) => (
            <TaskCard key={card.id} card={card} onEdit={() => onEditCard(card)} />
          ))}
        </SortableContext>
        {list.cards.length === 0 && <div className="empty-list">Drop a card here</div>}
      </div>
      <button className="add-card" type="button" onClick={onAddCard}>+ Add a card</button>
    </section>
  )
}