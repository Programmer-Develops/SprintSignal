import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'

export default function TaskCard({ card, onEdit }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: card.id })
  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.35 : 1,
  }

  return (
    <article
      ref={setNodeRef}
      style={style}
      className="task-card"
      {...attributes}
      {...listeners}
      onDoubleClick={onEdit}
    >
      <button className="card-open" type="button" onClick={onEdit} aria-label={`Edit ${card.title}`}>
        <div className="card-label-row">
          {card.labels?.map((label) => <span className={`card-label label-${label.toLowerCase()}`} key={label}>{label}</span>)}
        </div>
        <h3>{card.title}</h3>
        {card.description && <p>{card.description}</p>}
        <footer>
          {card.due && <span className="due-date">◷ {card.due}</span>}
          {card.assignee && <span className="assignee">{card.assignee}</span>}
        </footer>
      </button>
    </article>
  )
}