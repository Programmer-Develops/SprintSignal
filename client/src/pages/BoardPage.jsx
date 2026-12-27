import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  closestCorners,
  useSensor,
  useSensors,
} from '@dnd-kit/core'
import { sortableKeyboardCoordinates } from '@dnd-kit/sortable'
import { Eye, Info, Plus, X } from 'lucide-react'
import { useWorkspaceContext } from '../context/WorkspaceContext'
import { canEditCards, canManageLists } from '../utils/permissions'
import { DEMO_PERSONAS } from '../utils/seedData'
import WorkspaceSidebar from '../components/WorkspaceSidebar'
import BoardHeader from '../components/BoardHeader'
import FilterBar from '../components/FilterBar'
import ListColumn from '../components/ListColumn'
import { TaskCardPreview } from '../components/TaskCard'
import TaskModal from '../components/TaskModal'
import BoardPulsePanel from '../components/BoardPulsePanel'
import TeamAccessModal from '../components/TeamAccessModal'
import AuthModal from '../components/AuthModal'
import BoardSettingsModal from '../components/BoardSettingsModal'
import MyTasksView from '../components/MyTasksView'
import SignalsInboxView from '../components/SignalsInboxView'
import WorkspaceSettingsView from '../components/WorkspaceSettingsView'
import ToastStack from '../components/ToastStack'

export default function BoardPage() {
  const ws = useWorkspaceContext()
  const { theme, toggleTheme } = ws
  const [activeView, setActiveView] = useState('board') // 'board' | 'my-tasks' | 'inbox' | 'settings'
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [pulseOpen, setPulseOpen] = useState(false)
  const [teamModalOpen, setTeamModalOpen] = useState(false)
  const [authModalOpen, setAuthModalOpen] = useState(false)
  const [settingsModalOpen, setSettingsModalOpen] = useState(false)
  const [sampleBannerDismissed, setSampleBannerDismissed] = useState(false)
  const [cardModal, setCardModal] = useState(null)
  const [activeDragCard, setActiveDragCard] = useState(null)
  const [spotlightCardId, setSpotlightCardId] = useState(null)
  const [addingList, setAddingList] = useState(false)
  const [newListTitle, setNewListTitle] = useState('')
  const [newListStage, setNewListStage] = useState('active')
  const [newListWip, setNewListWip] = useState('')

  const [filters, setFilters] = useState({
    query: '',
    signal: 'all',
    assignee: 'all',
    priority: 'all',
  })

  const cardNodeRefs = useRef(new Map())
  const boardCanvasRef = useRef(null)
  const spotlightTimerRef = useRef(null)

  useEffect(() => {
    if (boardCanvasRef.current) {
      boardCanvasRef.current.scrollLeft = 0
    }
  }, [ws.activeBoard?.id, activeView])

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )

  const registerCardRef = useCallback((cardId, node) => {
    if (node) cardNodeRefs.current.set(cardId, node)
    else cardNodeRefs.current.delete(cardId)
  }, [])

  const editableCards = canEditCards(ws.currentRole)
  const manageableLists = canManageLists(ws.currentRole)
  const isSampleWorkspace = Boolean(
    ws.user?.isDemo ||
      DEMO_PERSONAS.some(
        (p) => p.email.toLowerCase() === (ws.user?.email || '').toLowerCase(),
      ),
  )

  const cardMatchesFilters = useCallback(
    (card) => {
      const sig = ws.riskAnalysis?.cardSignals?.[card.id]
      if (filters.query.trim()) {
        const q = filters.query.trim().toLowerCase()
        const hay = `${card.key} ${card.title} ${card.description} ${card.blockerReason} ${(card.labels || []).join(' ')}`.toLowerCase()
        if (!hay.includes(q)) return false
      }
      if (filters.signal === 'risk') {
        if (!sig || (sig.level !== 'critical' && sig.level !== 'warning')) return false
      } else if (filters.signal === 'overdue') {
        if (!sig || sig.daysOverdue <= 0) return false
      } else if (filters.signal === 'mine') {
        if ((card.assigneeEmail || '').toLowerCase() !== (ws.user?.email || '').toLowerCase()) {
          return false
        }
      }
      if (filters.assignee !== 'all') {
        if (filters.assignee === 'unassigned') {
          if (card.assigneeEmail) return false
        } else if ((card.assigneeEmail || '').toLowerCase() !== filters.assignee) {
          return false
        }
      }
      if (filters.priority !== 'all' && card.priority !== filters.priority) return false
      return true
    },
    [filters, ws.riskAnalysis?.cardSignals, ws.user?.email],
  )

  const filteredLists = useMemo(() => {
    if (!ws.activeBoard) return []
    return ws.activeBoard.lists.map((list) => ({
      list,
      visibleCards: list.cards.filter(cardMatchesFilters),
    }))
  }, [cardMatchesFilters, ws.activeBoard])

  const totalCards = useMemo(
    () => (ws.activeBoard?.lists || []).reduce((sum, l) => sum + l.cards.length, 0),
    [ws.activeBoard],
  )

  const visibleCardsCount = useMemo(
    () => filteredLists.reduce((sum, entry) => sum + entry.visibleCards.length, 0),
    [filteredLists],
  )

  function findListContainingCard(cardId) {
    return ws.activeBoard?.lists.find((l) => l.cards.some((c) => c.id === cardId))
  }

  function handleDragStart(event) {
    if (!editableCards) return
    const card = ws.activeBoard?.lists
      .flatMap((l) => l.cards)
      .find((c) => c.id === event.active.id)
    setActiveDragCard(card || null)
  }

  function handleDragEnd(event) {
    setActiveDragCard(null)
    if (!editableCards) return
    const { active, over } = event
    if (!over) return

    const sourceList = findListContainingCard(active.id)
    if (!sourceList) return

    const overIsList = ws.activeBoard.lists.find((l) => l.id === over.id)
    const targetList = overIsList || findListContainingCard(over.id)
    if (!targetList) return

    const oldIndex = sourceList.cards.findIndex((c) => c.id === active.id)
    let targetIndex
    if (overIsList) {
      targetIndex = targetList.cards.length
    } else {
      const overIdx = targetList.cards.findIndex((c) => c.id === over.id)
      targetIndex = overIdx >= 0 ? overIdx : targetList.cards.length
    }

    if (sourceList.id === targetList.id && oldIndex === targetIndex) return

    ws.moveCard({
      cardId: active.id,
      targetListId: targetList.id,
      targetIndex,
    })
  }

  async function handleAddListSubmit(e) {
    e.preventDefault()
    if (!newListTitle.trim()) return
    const ok = await ws.addList({
      title: newListTitle.trim(),
      stage: newListStage,
      wipLimit: newListWip.trim() ? Number(newListWip) : null,
    })
    if (ok) {
      setNewListTitle('')
      setNewListStage('active')
      setNewListWip('')
      setAddingList(false)
    }
  }

  const focusCardOnBoard = useCallback(
    (cardId, openDrawer = false) => {
      if (!ws.activeBoard) return
      setActiveView('board')
      setFilters({ query: '', signal: 'all', assignee: 'all', priority: 'all' })
      setSpotlightCardId(cardId)

      if (spotlightTimerRef.current) clearTimeout(spotlightTimerRef.current)
      spotlightTimerRef.current = setTimeout(() => setSpotlightCardId(null), 5000)

      setTimeout(() => {
        const el = cardNodeRefs.current.get(cardId)
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'center' })
        }
        const shouldOpen = openDrawer || window.innerWidth < 1120
        if (shouldOpen) {
          for (const list of ws.activeBoard.lists) {
            const card = list.cards.find((c) => c.id === cardId)
            if (card) {
              setCardModal({ mode: 'edit', listId: list.id, card })
              break
            }
          }
        }
      }, 80)
    },
    [ws.activeBoard],
  )

  const handleJumpFromSubview = useCallback(
    (boardId, listId, card) => {
      ws.setActiveBoardId(boardId)
      setActiveView('board')
      setSpotlightCardId(card.id)
      if (spotlightTimerRef.current) clearTimeout(spotlightTimerRef.current)
      spotlightTimerRef.current = setTimeout(() => setSpotlightCardId(null), 4500)
      setCardModal({ mode: 'edit', listId, card })
    },
    [ws],
  )

  const pulseIsStale = useMemo(() => {
    const generatedAt = ws.pulseState.data?.generatedAt
    if (!generatedAt || !ws.activeBoard) return false
    const genTime = new Date(generatedAt).getTime()
    const latestCardTouch = ws.activeBoard.lists
      .flatMap((l) => l.cards)
      .reduce((max, c) => Math.max(max, new Date(c.updatedAt || 0).getTime()), 0)
    return latestCardTouch > genTime + 1000
  }, [ws.activeBoard, ws.pulseState.data?.generatedAt])

  function handleTogglePulse() {
    const next = !pulseOpen
    setPulseOpen(next)
    if (next && !ws.pulseState.data && !ws.pulseState.loading) {
      ws.runBoardPulse()
    }
  }

  if (ws.loading) {
    return (
      <div className="workspace-loading">
        <div className="loading-card">
          <div className="loading-spinner" />
          <div style={{ textAlign: 'center' }}>
            <strong style={{ display: 'block', fontSize: 14.5 }}>Loading SprintSignal</strong>
            <span style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
              Preparing your workspace...
            </span>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="workspace-shell">
      <WorkspaceSidebar
        boards={ws.boards}
        activeBoardId={ws.activeBoard?.id}
        activeView={activeView}
        activeRisk={ws.riskAnalysis}
        user={ws.user}
        currentRole={ws.currentRole}
        canCreateBoard={ws.currentRole !== 'viewer'}
        isOpen={sidebarOpen}
        onCloseMobile={() => setSidebarOpen(false)}
        onSelectView={setActiveView}
        onSelectBoard={ws.setActiveBoardId}
        onCreateBoard={ws.createBoard}
        onOpenAuthModal={() => setAuthModalOpen(true)}
      />

      <main className="workspace-main">
        <BoardHeader
          activeView={activeView}
          board={ws.activeBoard}
          user={ws.user}
          currentRole={ws.currentRole}
          riskHealth={ws.riskAnalysis?.health}
          theme={theme}
          pulseOpen={pulseOpen}
          onToggleTheme={toggleTheme}
          onOpenMobileSidebar={() => setSidebarOpen(true)}
          onTogglePulse={handleTogglePulse}
          onOpenTeamModal={() => setTeamModalOpen(true)}
          onOpenSettingsModal={() => setSettingsModalOpen(true)}
          onSwitchDemoRole={ws.switchDemoRole}
        />

        {isSampleWorkspace && !sampleBannerDismissed && (
          <div className="sample-banner" role="note">
            <div className="sample-banner-left">
              <Info size={14} style={{ flexShrink: 0 }} />
              <span>
                <strong>Sample workspace</strong> — You&apos;re exploring SprintSignal with sample
                sprint data. Create an account to start a private workspace for your team.
              </span>
            </div>
            <div className="sample-banner-actions">
              <Link to="/signup" className="btn btn-sm btn-secondary">
                Create account
              </Link>
              <button
                type="button"
                className="icon-btn sm"
                onClick={() => setSampleBannerDismissed(true)}
                aria-label="Dismiss sample workspace notice"
              >
                <X size={13} />
              </button>
            </div>
          </div>
        )}

        {ws.currentRole === 'viewer' && (
          <div className="viewer-banner" role="status">
            <div className="viewer-banner-left">
              <Eye size={14} />
              <span>
                Read-only Viewer access — editing and drag-and-drop are disabled for Viewers. You
                can inspect tasks and run Board Pulse.
              </span>
            </div>
            <div className="viewer-banner-actions">
              <button
                type="button"
                className="btn btn-sm btn-secondary"
                onClick={() => ws.switchDemoRole('member')}
              >
                Switch to Member
              </button>
              <button
                type="button"
                className="btn btn-sm btn-primary"
                onClick={() => ws.switchDemoRole('owner')}
              >
                Switch to Owner
              </button>
            </div>
          </div>
        )}

        {activeView === 'my-tasks' && (
          <MyTasksView
            boards={ws.boards}
            user={ws.user}
            onJumpToCard={handleJumpFromSubview}
          />
        )}

        {activeView === 'inbox' && (
          <SignalsInboxView
            boards={ws.boards}
            onOpenBoard={(boardId) => {
              ws.setActiveBoardId(boardId)
              setActiveView('board')
            }}
            onJumpToCard={handleJumpFromSubview}
          />
        )}

        {activeView === 'settings' && ws.activeBoard && (
          <WorkspaceSettingsView
            key={ws.activeBoard.id}
            board={ws.activeBoard}
            boardsCount={ws.boards.length}
            currentUser={ws.user}
            currentRole={ws.currentRole}
            onSaveBoard={ws.updateBoardSettings}
            onDeleteBoard={async (boardId) => {
              const ok = await ws.deleteBoard(boardId)
              if (ok) setActiveView('board')
            }}
            onInvite={ws.inviteMember}
            onChangeRole={ws.updateMemberRole}
            onRemoveMember={ws.removeMember}
          />
        )}

        {activeView === 'board' && (
          <>
            <FilterBar
              filters={filters}
              onChange={setFilters}
              members={ws.activeBoard?.members || []}
              riskCounts={{
                atRisk: ws.riskAnalysis?.health?.metrics?.atRisk || 0,
              }}
              visibleCount={visibleCardsCount}
              totalCount={totalCards}
              canCreateCard={editableCards}
              onQuickAddCard={() =>
                setCardModal({
                  mode: 'create',
                  listId: ws.activeBoard?.lists?.[0]?.id || '',
                })
              }
            />

            <div className="board-workspace-area">
              <DndContext
                sensors={sensors}
                collisionDetection={closestCorners}
                onDragStart={handleDragStart}
                onDragEnd={handleDragEnd}
                onDragCancel={() => setActiveDragCard(null)}
              >
                <section
                  ref={boardCanvasRef}
                  className="board-canvas"
                  aria-label={`${ws.activeBoard?.title || 'Sprint'} kanban board`}
                >
                  {filteredLists.map(({ list, visibleCards }) => (
                    <ListColumn
                      key={list.id}
                      list={list}
                      visibleCards={visibleCards}
                      cardSignals={ws.riskAnalysis?.cardSignals}
                      canEditCards={editableCards}
                      canManageLists={manageableLists}
                      spotlightCardId={spotlightCardId}
                      onAddCard={(listId) => setCardModal({ mode: 'create', listId })}
                      onOpenCard={(listId, card) => setCardModal({ mode: 'edit', listId, card })}
                      onUpdateList={ws.updateList}
                      onDeleteList={ws.deleteList}
                      registerCardRef={registerCardRef}
                    />
                  ))}

                  {manageableLists && (
                    <div className="add-list-card">
                      {!addingList ? (
                        <button
                          type="button"
                          className="add-list-trigger"
                          onClick={() => setAddingList(true)}
                        >
                          <Plus size={15} />
                          Add list
                        </button>
                      ) : (
                        <form className="add-list-form" onSubmit={handleAddListSubmit}>
                          <input
                            autoFocus
                            placeholder="List name (e.g. QA Blocked)"
                            value={newListTitle}
                            onChange={(e) => setNewListTitle(e.target.value)}
                            maxLength={60}
                          />
                          <div className="add-list-row">
                            <select
                              value={newListStage}
                              onChange={(e) => setNewListStage(e.target.value)}
                            >
                              <option value="backlog">Backlog</option>
                              <option value="active">Active</option>
                              <option value="review">Review</option>
                              <option value="done">Done</option>
                            </select>
                            <input
                              type="number"
                              min="1"
                              max="20"
                              placeholder="WIP"
                              value={newListWip}
                              onChange={(e) => setNewListWip(e.target.value)}
                              title="Optional WIP limit"
                            />
                          </div>
                          <div className="inline-create-actions">
                            <button
                              type="button"
                              className="btn btn-sm btn-ghost"
                              onClick={() => {
                                setAddingList(false)
                                setNewListTitle('')
                              }}
                            >
                              Cancel
                            </button>
                            <button
                              type="submit"
                              className="btn btn-sm btn-primary"
                              disabled={!newListTitle.trim()}
                            >
                              Add list
                            </button>
                          </div>
                        </form>
                      )}
                    </div>
                  )}
                </section>

                <DragOverlay>
                  {activeDragCard ? (
                    <div className="task-card drag-overlay-card">
                      <TaskCardPreview
                        card={activeDragCard}
                        signalMeta={ws.riskAnalysis?.cardSignals?.[activeDragCard.id]}
                      />
                    </div>
                  ) : null}
                </DragOverlay>
              </DndContext>

              {pulseOpen && ws.activeBoard && (
                <BoardPulsePanel
                  boardTitle={ws.activeBoard.title}
                  pulseState={ws.pulseState}
                  isStale={pulseIsStale}
                  onRefresh={ws.runBoardPulse}
                  onClose={() => setPulseOpen(false)}
                  onLocateCard={(cardId) => focusCardOnBoard(cardId, false)}
                  onOpenCard={(cardId) => focusCardOnBoard(cardId, true)}
                  onCopied={(msg, tone = 'success') => ws.pushToast(msg, tone)}
                />
              )}
            </div>
          </>
        )}
      </main>

      {cardModal && ws.activeBoard && (
        <TaskModal
          modal={cardModal}
          board={ws.activeBoard}
          signalMeta={cardModal.card ? ws.riskAnalysis?.cardSignals?.[cardModal.card.id] : null}
          canEdit={editableCards}
          onClose={() => setCardModal(null)}
          onCreate={ws.createCard}
          onUpdate={ws.updateCard}
          onDelete={ws.deleteCard}
          onAddComment={ws.addComment}
        />
      )}

      {teamModalOpen && ws.activeBoard && (
        <TeamAccessModal
          board={ws.activeBoard}
          currentUser={ws.user}
          currentRole={ws.currentRole}
          onClose={() => setTeamModalOpen(false)}
          onInvite={ws.inviteMember}
          onChangeRole={ws.updateMemberRole}
          onRemoveMember={ws.removeMember}
        />
      )}

      {authModalOpen && (
        <AuthModal
          syncMode={ws.syncMode}
          theme={theme}
          onClose={() => setAuthModalOpen(false)}
          onSignIn={ws.signIn}
          onRegister={ws.register}
          onGoogleSignIn={ws.signInWithGoogle}
          onSwitchDemoRole={ws.switchDemoRole}
        />
      )}

      {settingsModalOpen && ws.activeBoard && (
        <BoardSettingsModal
          board={ws.activeBoard}
          canDelete={ws.boards.length > 1}
          onClose={() => setSettingsModalOpen(false)}
          onSave={ws.updateBoardSettings}
          onDelete={ws.deleteBoard}
        />
      )}

      <ToastStack toasts={ws.toasts} onDismiss={ws.dismissToast} />
    </div>
  )
}
