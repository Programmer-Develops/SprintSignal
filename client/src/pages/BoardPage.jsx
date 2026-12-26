import { useEffect, useMemo, useState } from 'react'
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  closestCorners,
  useSensor,
  useSensors,
} from '@dnd-kit/core'
import { arrayMove } from '@dnd-kit/sortable'
import BoardHeader from '../components/BoardHeader'
import ListColumn from '../components/ListColumn'
import TaskModal from '../components/TaskModal'

const STORAGE_KEY = 'sprintsignal-board'

const seedBoard = {
  id: 'product-roadmap',
  title: 'Sprint Planning',
  lists: [
    {
      id: 'backlog',
      title: 'Backlog',
      cards: [
        { id: 'card-1', title: 'Research competitor onboarding', description: 'Review the first-run experience across leading tools.', labels: ['Research'], due: 'Jan 16', assignee: 'AM' },
        { id: 'card-2', title: 'Define analytics events', description: 'Document the key activation and retention events.', labels: ['Planning'], due: 'Jan 18', assignee: 'SK' },
      ],
    },
    {
      id: 'progress',
      title: 'In Progress',
      cards: [
        { id: 'card-3', title: 'Build drag-and-drop board', description: 'Support moving cards between lists and reordering.', labels: ['Development'], due: 'Today', assignee: 'SP' },
        { id: 'card-4', title: 'Create empty and error states', description: 'Ensure data-driven screens have clear feedback.', labels: ['UX'], due: 'Jan 17', assignee: 'JL' },
      ],
    },
    {
      id: 'review',
      title: 'Review',
      cards: [
        { id: 'card-5', title: 'Responsive board layout', description: 'Verify the board works on tablet and mobile.', labels: ['Design'], due: 'Jan 19', assignee: 'AM' },
      ],
    },
    {
      id: 'done',
      title: 'Done',
      cards: [
        { id: 'card-6', title: 'Set up project structure', description: 'Create the React and Express application foundation.', labels: ['Setup'], due: 'Jan 12', assignee: 'SP' },
        { id: 'card-7', title: 'Create MongoDB board model', description: 'Model boards, lists, cards, and card metadata.', labels: ['Backend'], due: 'Jan 13', assignee: 'SK' },
      ],
    },
  ],
}

function loadBoard() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    return saved ? JSON.parse(saved) : seedBoard
  } catch {
    return seedBoard
  }
}

export default function BoardPage() {
  const [board, setBoard] = useState(loadBoard)
  const [activeCard, setActiveCard] = useState(null)
  const [modal, setModal] = useState(null)
  const [error, setError] = useState('')
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }))

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(board))
  }, [board])

  const cardCount = useMemo(
    () => board.lists.reduce((count, list) => count + list.cards.length, 0),
    [board.lists],
  )

  function saveCard(listId, card) {
    setBoard((current) => ({
      ...current,
      lists: current.lists.map((list) => {
        if (list.id !== listId) return list
        const exists = list.cards.some((item) => item.id === card.id)
        return {
          ...list,
          cards: exists
            ? list.cards.map((item) => (item.id === card.id ? card : item))
            : [...list.cards, card],
        }
      }),
    }))
    setModal(null)
  }

  function deleteCard(listId, cardId) {
    setBoard((current) => ({
      ...current,
      lists: current.lists.map((list) =>
        list.id === listId
          ? { ...list, cards: list.cards.filter((card) => card.id !== cardId) }
          : list,
      ),
    }))
    setModal(null)
  }

  function addList(title) {
    const cleanTitle = title.trim()
    if (!cleanTitle) {
      setError('List name is required.')
      return
    }
    setBoard((current) => ({
      ...current,
      lists: [...current.lists, { id: `list-${Date.now()}`, title: cleanTitle, cards: [] }],
    }))
  }

  function findListByCard(cardId) {
    return board.lists.find((list) => list.cards.some((card) => card.id === cardId))
  }

  function handleDragStart(event) {
    const card = board.lists.flatMap((list) => list.cards).find((item) => item.id === event.active.id)
    setActiveCard(card || null)
  }

  function handleDragOver(event) {
    const { active, over } = event
    if (!over) return
    const source = findListByCard(active.id)
    const target = board.lists.find((list) => list.id === over.id)
      || findListByCard(over.id)
    if (!source || !target || source.id === target.id) return

    setBoard((current) => {
      const sourceList = current.lists.find((list) => list.id === source.id)
      const targetList = current.lists.find((list) => list.id === target.id)
      const cardIndex = sourceList.cards.findIndex((card) => card.id === active.id)
      const card = sourceList.cards[cardIndex]
      if (!card) return current
      const overIndex = targetList.cards.findIndex((item) => item.id === over.id)
      const insertIndex = overIndex >= 0 ? overIndex : targetList.cards.length
      return {
        ...current,
        lists: current.lists.map((list) => {
          if (list.id === source.id) return { ...list, cards: list.cards.filter((item) => item.id !== active.id) }
          if (list.id === target.id) {
            const cards = [...list.cards]
            cards.splice(insertIndex, 0, card)
            return { ...list, cards }
          }
          return list
        }),
      }
    })
  }

  function handleDragEnd(event) {
    setActiveCard(null)
    const { active, over } = event
    if (!over) return
    const source = findListByCard(active.id)
    if (!source) return
    const oldIndex = source.cards.findIndex((card) => card.id === active.id)
    const newIndex = source.cards.findIndex((card) => card.id === over.id)
    if (oldIndex !== -1 && newIndex !== -1 && oldIndex !== newIndex) {
      setBoard((current) => ({
        ...current,
        lists: current.lists.map((list) =>
          list.id === source.id
            ? { ...list, cards: arrayMove(list.cards, oldIndex, newIndex) }
            : list,
        ),
      }))
    }
  }

  return (
    <main className="app-shell">
      <BoardHeader
        title={board.title}
        cardCount={cardCount}
        onAddCard={() => setModal({ mode: 'create', listId: board.lists[0]?.id })}
      />
      {error && <div className="global-error" role="alert">{error}<button onClick={() => setError('')}>Dismiss</button></div>}
      <DndContext
        sensors={sensors}
        collisionDetection={closestCorners}
        onDragStart={handleDragStart}
        onDragOver={handleDragOver}
        onDragEnd={handleDragEnd}
        onDragCancel={() => setActiveCard(null)}
      >
        <section className="board" aria-label={`${board.title} board`}>
          {board.lists.map((list) => (
            <ListColumn
              key={list.id}
              list={list}
              onAddCard={() => setModal({ mode: 'create', listId: list.id })}
              onEditCard={(card) => setModal({ mode: 'edit', listId: list.id, card })}
            />
          ))}
          <button className="add-list" type="button" onClick={() => {
            const title = window.prompt('List name')
            if (title) addList(title)
          }}>+ Add another list</button>
        </section>
        <DragOverlay>{activeCard ? <div className="drag-card">{activeCard.title}</div> : null}</DragOverlay>
      </DndContext>
      {modal && (
        <TaskModal
          modal={modal}
          onClose={() => setModal(null)}
          onSave={(card) => saveCard(modal.listId, card)}
          onDelete={(cardId) => deleteCard(modal.listId, cardId)}
        />
      )}
    </main>
  )
}