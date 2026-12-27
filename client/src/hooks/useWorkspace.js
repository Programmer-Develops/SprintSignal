import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  checkHealth,
  demoLogin,
  fetchCurrentUser,
  loginWithCredentials,
  loginWithGoogle,
  registerAccount,
} from '../api/auth'
import {
  addCardCommentApi,
  createBoardApi,
  createCardApi,
  createListApi,
  deleteBoardApi,
  deleteCardApi,
  deleteListApi,
  fetchBoards,
  generateBoardPulseApi,
  inviteMemberApi,
  removeMemberApi,
  reorderCardsApi,
  updateBoardApi,
  updateCardApi,
  updateListApi,
  updateMemberRoleApi,
} from '../api/boards'
import { analyzeBoardRisks, buildLocalPulse } from '../utils/riskEngine'
import { createOfflineSeedBoards, DEMO_PERSONAS } from '../utils/seedData'
import { canEditCards, canManageBoard, canManageLists, canManageMembers } from '../utils/permissions'

const SESSION_KEY = 'sprintsignal_session_v2'
const OFFLINE_BOARDS_KEY = 'sprintsignal_offline_boards_v2'
const ACTIVE_BOARD_KEY = 'sprintsignal_active_board_v2'

function readJson(key, fallback = null) {
  try {
    const raw = localStorage.getItem(key)
    return raw ? JSON.parse(raw) : fallback
  } catch {
    return fallback
  }
}

function getRoleOnBoard(board, user) {
  if (!board || !user) return 'viewer'
  const email = (user.email || '').toLowerCase()
  const member = (board.members || []).find(
    (m) => (m.email || '').toLowerCase() === email || (m.userId && m.userId === user.id),
  )
  return member?.role || board.currentUserRole || 'viewer'
}

function deriveInitials(name = '') {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (!parts.length) return 'TM'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
}

export function useWorkspace() {
  const [user, setUser] = useState(null)
  const [token, setToken] = useState(null)
  const [syncMode, setSyncMode] = useState('connecting') // 'cloud' | 'offline' | 'connecting'
  const [aiEngineInfo, setAiEngineInfo] = useState(null)
  const [boards, setBoards] = useState([])
  const [activeBoardId, setActiveBoardId] = useState(() => localStorage.getItem(ACTIVE_BOARD_KEY) || '')
  const [loading, setLoading] = useState(true)
  const [pulseState, setPulseState] = useState({ boardId: '', data: null, loading: false, error: '' })
  const [toasts, setToasts] = useState([])
  const toastCounter = useRef(0)
  const bootedRef = useRef(false)

  const pushToast = useCallback((message, tone = 'info') => {
    const id = `toast-${Date.now()}-${++toastCounter.current}`
    setToasts((prev) => [...prev.slice(-3), { id, message, tone }])
    setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id))
    }, 4200)
  }, [])

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((item) => item.id !== id))
  }, [])

  const persistOfflineBoards = useCallback((nextBoards) => {
    try {
      localStorage.setItem(OFFLINE_BOARDS_KEY, JSON.stringify(nextBoards))
    } catch {
      // Ignore storage quota errors
    }
  }, [])

  const bootOffline = useCallback((preferredRole = 'owner', reasonMessage = '') => {
    const savedBoards = readJson(OFFLINE_BOARDS_KEY)
    const initialBoards = Array.isArray(savedBoards) && savedBoards.length > 0
      ? savedBoards
      : createOfflineSeedBoards()
    persistOfflineBoards(initialBoards)

    const persona = DEMO_PERSONAS.find((p) => p.role === preferredRole) || DEMO_PERSONAS[0]
    setUser(persona)
    setToken(null)
    setSyncMode('offline')
    setBoards(initialBoards)
    setActiveBoardId((prev) =>
      initialBoards.some((b) => b.id === prev) ? prev : initialBoards[0]?.id || '',
    )
    setLoading(false)
    if (reasonMessage) pushToast(reasonMessage, 'warning')
  }, [persistOfflineBoards, pushToast])

  const loadCloudBoards = useCallback(async (authToken, activeUser) => {
    const remoteBoards = await fetchBoards(authToken)
    setBoards(remoteBoards)
    persistOfflineBoards(remoteBoards)
    setActiveBoardId((prev) =>
      remoteBoards.some((b) => b.id === prev) ? prev : remoteBoards[0]?.id || '',
    )
    setSyncMode('cloud')
    setUser(activeUser)
    setToken(authToken)
    localStorage.setItem(SESSION_KEY, JSON.stringify({ token: authToken, user: activeUser }))
    return remoteBoards
  }, [persistOfflineBoards])

  const runBootstrap = useCallback(async () => {
    try {
      const health = await checkHealth(5000)
      setAiEngineInfo(health?.aiEngine || null)

      const savedSession = readJson(SESSION_KEY)
      if (savedSession?.token) {
        try {
          const me = await fetchCurrentUser(savedSession.token)
          await loadCloudBoards(savedSession.token, me.user)
          setLoading(false)
          return
        } catch {
          localStorage.removeItem(SESSION_KEY)
        }
      }

      const demo = await demoLogin('owner')
      await loadCloudBoards(demo.token, demo.user)
      setLoading(false)
    } catch {
      bootOffline('owner', 'Connecting to cloud server — using local demo workspace while API wakes up.')

      // Render free-tier cold starts can take ~25-40s; silently reconnect once awake
      checkHealth(45000)
        .then(async (health) => {
          setAiEngineInfo(health?.aiEngine || null)
          const savedSession = readJson(SESSION_KEY)
          if (savedSession?.token) {
            try {
              const me = await fetchCurrentUser(savedSession.token)
              await loadCloudBoards(savedSession.token, me.user)
              pushToast('Reconnected to MongoDB cloud workspace', 'success')
              return
            } catch {
              localStorage.removeItem(SESSION_KEY)
            }
          }
          const demo = await demoLogin('owner')
          await loadCloudBoards(demo.token, demo.user)
          pushToast('Connected to MongoDB cloud workspace', 'success')
        })
        .catch(() => {
          // Stay cleanly in offline demo mode if API remains unreachable
        })
    }
  }, [bootOffline, loadCloudBoards, pushToast])

  const reconnect = useCallback(async () => {
    setLoading(true)
    await runBootstrap()
  }, [runBootstrap])

  useEffect(() => {
    if (bootedRef.current) return
    bootedRef.current = true
    runBootstrap()
  }, [runBootstrap])

  useEffect(() => {
    if (activeBoardId) {
      localStorage.setItem(ACTIVE_BOARD_KEY, activeBoardId)
    }
  }, [activeBoardId])

  const activeBoard = useMemo(
    () => boards.find((b) => b.id === activeBoardId) || boards[0] || null,
    [boards, activeBoardId],
  )

  const currentRole = useMemo(
    () => getRoleOnBoard(activeBoard, user),
    [activeBoard, user],
  )

  const riskAnalysis = useMemo(
    () => (activeBoard ? analyzeBoardRisks(activeBoard) : null),
    [activeBoard],
  )

  const activePulseState = useMemo(() => {
    if (!activeBoard || pulseState.boardId !== activeBoard.id) {
      return { data: null, loading: false, error: '' }
    }
    return pulseState
  }, [activeBoard, pulseState])

  const replaceBoard = useCallback(
    (updatedBoard) => {
      setBoards((prev) => {
        const next = prev.map((b) => (b.id === updatedBoard.id ? updatedBoard : b))
        persistOfflineBoards(next)
        return next
      })
    },
    [persistOfflineBoards],
  )

  const updateBoardsState = useCallback(
    (updater) => {
      setBoards((prev) => {
        const next = updater(prev)
        persistOfflineBoards(next)
        return next
      })
    },
    [persistOfflineBoards],
  )

  // Auth & Demo Role Switching
  const switchDemoRole = useCallback(
    async (role) => {
      if (syncMode === 'cloud') {
        try {
          const res = await demoLogin(role)
          await loadCloudBoards(res.token, res.user)
          pushToast(`Switched session to ${res.user.name} (${role.toUpperCase()})`, 'success')
          return true
        } catch (err) {
          if (err.isNetworkError) {
            bootOffline(role, 'Lost connection to API — switched to local demo mode.')
            return true
          }
          pushToast(err.message || 'Could not switch role.', 'error')
          return false
        }
      }

      const persona = DEMO_PERSONAS.find((p) => p.role === role) || DEMO_PERSONAS[0]
      setUser(persona)
      pushToast(`Switched offline persona to ${persona.name} (${role.toUpperCase()})`, 'info')
      return true
    },
    [bootOffline, loadCloudBoards, pushToast, syncMode],
  )

  const signIn = useCallback(
    async ({ email, password }) => {
      const res = await loginWithCredentials({ email, password })
      await loadCloudBoards(res.token, res.user)
      pushToast(`Signed in as ${res.user.name}`, 'success')
      return res.user
    },
    [loadCloudBoards, pushToast],
  )

  const register = useCallback(
    async ({ name, email, password }) => {
      const res = await registerAccount({ name, email, password })
      await loadCloudBoards(res.token, res.user)
      pushToast(`Welcome to SprintSignal, ${res.user.name}!`, 'success')
      return res.user
    },
    [loadCloudBoards, pushToast],
  )

  const signInWithGoogle = useCallback(
    async (credential) => {
      const res = await loginWithGoogle(credential)
      await loadCloudBoards(res.token, res.user)
      pushToast(`Signed in with Google as ${res.user.name}`, 'success')
      return res.user
    },
    [loadCloudBoards, pushToast],
  )

  const signOut = useCallback(() => {
    localStorage.removeItem(SESSION_KEY)
    setToken(null)
    pushToast('Signed out of session', 'info')
  }, [pushToast])

  const guardRole = useCallback(
    (allowed, actionDesc) => {
      if (!allowed) {
        pushToast(`Permission denied (${currentRole}): cannot ${actionDesc}.`, 'error')
        return false
      }
      return true
    },
    [currentRole, pushToast],
  )

  // Board CRUD
  const createBoard = useCallback(
    async ({ title, description, sprintGoal, prefix }) => {
      const cleanTitle = title.trim()
      if (!cleanTitle) return null

      if (syncMode === 'cloud' && token) {
        try {
          const created = await createBoardApi(token, { title: cleanTitle, description, sprintGoal, prefix })
          updateBoardsState((prev) => [...prev, created])
          setActiveBoardId(created.id)
          pushToast(`Created board "${created.title}"`, 'success')
          return created
        } catch (err) {
          pushToast(err.message, 'error')
          return null
        }
      }

      const newBoard = {
        id: `local-board-${Date.now()}`,
        title: cleanTitle,
        description: description?.trim() || '',
        sprintGoal: sprintGoal?.trim() || '',
        prefix: (prefix || cleanTitle.replace(/[^A-Za-z]/g, '').slice(0, 2) || 'SP').toUpperCase(),
        nextCardNumber: 101,
        members: [
          {
            name: user.name,
            email: user.email,
            initials: user.initials,
            avatarColor: user.avatarColor,
            role: 'owner',
          },
          ...DEMO_PERSONAS.filter((p) => p.email !== user.email),
        ],
        lists: [
          { id: `list-b-${Date.now()}`, title: 'Backlog', stage: 'backlog', wipLimit: null, cards: [] },
          { id: `list-a-${Date.now() + 1}`, title: 'In Progress', stage: 'active', wipLimit: 3, cards: [] },
          { id: `list-r-${Date.now() + 2}`, title: 'In Review', stage: 'review', wipLimit: 2, cards: [] },
          { id: `list-d-${Date.now() + 3}`, title: 'Done', stage: 'done', wipLimit: null, cards: [] },
        ],
        activity: [],
      }
      updateBoardsState((prev) => [...prev, newBoard])
      setActiveBoardId(newBoard.id)
      pushToast(`Created board "${newBoard.title}"`, 'success')
      return newBoard
    },
    [pushToast, syncMode, token, updateBoardsState, user],
  )

  const updateBoardSettings = useCallback(
    async (payload) => {
      if (!activeBoard || !guardRole(canManageBoard(currentRole), 'edit board settings')) return false
      if (syncMode === 'cloud' && token) {
        try {
          const updated = await updateBoardApi(token, activeBoard.id, payload)
          replaceBoard(updated)
          pushToast('Board settings updated', 'success')
          return true
        } catch (err) {
          pushToast(err.message, 'error')
          return false
        }
      }
      replaceBoard({ ...activeBoard, ...payload })
      pushToast('Board settings updated', 'success')
      return true
    },
    [activeBoard, currentRole, guardRole, pushToast, replaceBoard, syncMode, token],
  )

  const deleteBoard = useCallback(
    async (boardId) => {
      if (!guardRole(canManageBoard(currentRole), 'delete this board')) return false
      if (boards.length <= 1) {
        pushToast('Keep at least one board in the workspace.', 'warning')
        return false
      }
      if (syncMode === 'cloud' && token) {
        try {
          await deleteBoardApi(token, boardId)
        } catch (err) {
          pushToast(err.message, 'error')
          return false
        }
      }
      const remaining = boards.filter((b) => b.id !== boardId)
      updateBoardsState(() => remaining)
      setActiveBoardId(remaining[0]?.id || '')
      pushToast('Board deleted', 'info')
      return true
    },
    [boards, currentRole, guardRole, pushToast, syncMode, token, updateBoardsState],
  )

  // Lists CRUD (Owner only)
  const addList = useCallback(
    async ({ title, stage = 'active', wipLimit = null }) => {
      if (!activeBoard || !guardRole(canManageLists(currentRole), 'add lists')) return false
      const cleanTitle = title.trim()
      if (!cleanTitle) return false

      if (syncMode === 'cloud' && token) {
        try {
          const updated = await createListApi(token, activeBoard.id, { title: cleanTitle, stage, wipLimit })
          replaceBoard(updated)
          pushToast(`Added list "${cleanTitle}"`, 'success')
          return true
        } catch (err) {
          pushToast(err.message, 'error')
          return false
        }
      }

      replaceBoard({
        ...activeBoard,
        lists: [...activeBoard.lists, { id: `list-${Date.now()}`, title: cleanTitle, stage, wipLimit, cards: [] }],
      })
      pushToast(`Added list "${cleanTitle}"`, 'success')
      return true
    },
    [activeBoard, currentRole, guardRole, pushToast, replaceBoard, syncMode, token],
  )

  const updateList = useCallback(
    async (listId, payload) => {
      if (!activeBoard || !guardRole(canManageLists(currentRole), 'update lists or WIP limits')) return false
      if (syncMode === 'cloud' && token) {
        try {
          const updated = await updateListApi(token, activeBoard.id, listId, payload)
          replaceBoard(updated)
          pushToast('List updated', 'success')
          return true
        } catch (err) {
          pushToast(err.message, 'error')
          return false
        }
      }

      replaceBoard({
        ...activeBoard,
        lists: activeBoard.lists.map((l) => (l.id === listId ? { ...l, ...payload } : l)),
      })
      pushToast('List updated', 'success')
      return true
    },
    [activeBoard, currentRole, guardRole, pushToast, replaceBoard, syncMode, token],
  )

  const deleteList = useCallback(
    async (listId) => {
      if (!activeBoard || !guardRole(canManageLists(currentRole), 'delete lists')) return false
      if (syncMode === 'cloud' && token) {
        try {
          const updated = await deleteListApi(token, activeBoard.id, listId)
          replaceBoard(updated)
          pushToast('List deleted', 'info')
          return true
        } catch (err) {
          pushToast(err.message, 'error')
          return false
        }
      }

      replaceBoard({
        ...activeBoard,
        lists: activeBoard.lists.filter((l) => l.id !== listId),
      })
      pushToast('List deleted', 'info')
      return true
    },
    [activeBoard, currentRole, guardRole, pushToast, replaceBoard, syncMode, token],
  )

  // Card CRUD + DnD (Owner & Member)
  const createCard = useCallback(
    async (listId, payload) => {
      if (!activeBoard || !guardRole(canEditCards(currentRole), 'create cards')) return false
      if (syncMode === 'cloud' && token) {
        try {
          const updated = await createCardApi(token, activeBoard.id, listId, payload)
          replaceBoard(updated)
          pushToast('Card created', 'success')
          return true
        } catch (err) {
          pushToast(err.message, 'error')
          return false
        }
      }

      const member = activeBoard.members.find(
        (m) => m.email.toLowerCase() === (payload.assigneeEmail || '').toLowerCase(),
      )
      const cardNum = activeBoard.nextCardNumber || 101
      const nowIso = new Date().toISOString()
      const targetList = activeBoard.lists.find((l) => l.id === listId)
      const newCard = {
        id: `card-${Date.now()}`,
        key: `${activeBoard.prefix || 'SS'}-${cardNum}`,
        title: payload.title.trim(),
        description: payload.description?.trim() || '',
        priority: payload.priority || 'medium',
        labels: payload.labels || [],
        dueDate: payload.dueDate || '',
        assigneeEmail: member?.email || '',
        assigneeName: member?.name || '',
        assigneeInitials: member?.initials || '',
        assigneeColor: member?.avatarColor || '#475569',
        status: payload.status || 'on_track',
        blockerReason: payload.blockerReason?.trim() || '',
        blockedByCardIds: payload.blockedByCardIds || [],
        checklist: payload.checklist || [],
        comments: [],
        createdBy: user?.name || 'Teammate',
        createdAt: nowIso,
        updatedAt: nowIso,
        movedToListAt: nowIso,
        completedAt: targetList?.stage === 'done' ? nowIso : null,
      }

      replaceBoard({
        ...activeBoard,
        nextCardNumber: cardNum + 1,
        lists: activeBoard.lists.map((l) => (l.id === listId ? { ...l, cards: [...l.cards, newCard] } : l)),
      })
      pushToast(`Created ${newCard.key}`, 'success')
      return true
    },
    [activeBoard, currentRole, guardRole, pushToast, replaceBoard, syncMode, token, user],
  )

  const updateCard = useCallback(
    async (cardId, payload) => {
      if (!activeBoard || !guardRole(canEditCards(currentRole), 'edit cards')) return false
      if (syncMode === 'cloud' && token) {
        try {
          const updated = await updateCardApi(token, activeBoard.id, cardId, payload)
          replaceBoard(updated)
          pushToast('Card saved', 'success')
          return true
        } catch (err) {
          pushToast(err.message, 'error')
          return false
        }
      }

      const nowIso = new Date().toISOString()
      const member = 'assigneeEmail' in payload
        ? activeBoard.members.find((m) => m.email.toLowerCase() === (payload.assigneeEmail || '').toLowerCase())
        : null

      let movedCard = null
      let sourceListId = null

      const listsWithoutMove = activeBoard.lists.map((list) => {
        const idx = list.cards.findIndex((c) => c.id === cardId)
        if (idx === -1) return list
        sourceListId = list.id
        const existing = list.cards[idx]
        const updated = {
          ...existing,
          ...payload,
          updatedAt: nowIso,
          ...('assigneeEmail' in payload
            ? {
                assigneeEmail: member?.email || '',
                assigneeName: member?.name || '',
                assigneeInitials: member?.initials || '',
                assigneeColor: member?.avatarColor || '#475569',
              }
            : {}),
        }
        if (payload.targetListId && payload.targetListId !== list.id) {
          movedCard = updated
          return { ...list, cards: list.cards.filter((c) => c.id !== cardId) }
        }
        return { ...list, cards: list.cards.map((c) => (c.id === cardId ? updated : c)) }
      })

      const finalLists =
        movedCard && payload.targetListId && payload.targetListId !== sourceListId
          ? listsWithoutMove.map((list) => {
              if (list.id !== payload.targetListId) return list
              return {
                ...list,
                cards: [
                  ...list.cards,
                  {
                    ...movedCard,
                    movedToListAt: nowIso,
                    completedAt: list.stage === 'done' ? nowIso : null,
                    status: list.stage === 'done' ? 'on_track' : movedCard.status,
                  },
                ],
              }
            })
          : listsWithoutMove

      replaceBoard({ ...activeBoard, lists: finalLists })
      pushToast('Card saved', 'success')
      return true
    },
    [activeBoard, currentRole, guardRole, pushToast, replaceBoard, syncMode, token],
  )

  const addComment = useCallback(
    async (cardId, text) => {
      if (!activeBoard || !guardRole(canEditCards(currentRole), 'comment on cards')) return false
      const clean = text.trim()
      if (!clean) return false

      if (syncMode === 'cloud' && token) {
        try {
          const updated = await addCardCommentApi(token, activeBoard.id, cardId, clean)
          replaceBoard(updated)
          return true
        } catch (err) {
          pushToast(err.message, 'error')
          return false
        }
      }

      const nowIso = new Date().toISOString()
      const comment = {
        id: `cmt-${Date.now()}`,
        authorName: user?.name || 'Teammate',
        authorInitials: user?.initials || 'TM',
        authorRole: currentRole,
        text: clean,
        createdAt: nowIso,
      }
      replaceBoard({
        ...activeBoard,
        lists: activeBoard.lists.map((list) => ({
          ...list,
          cards: list.cards.map((c) =>
            c.id === cardId ? { ...c, updatedAt: nowIso, comments: [...(c.comments || []), comment] } : c,
          ),
        })),
      })
      return true
    },
    [activeBoard, currentRole, guardRole, pushToast, replaceBoard, syncMode, token, user],
  )

  const deleteCard = useCallback(
    async (cardId) => {
      if (!activeBoard || !guardRole(canEditCards(currentRole), 'delete cards')) return false
      if (syncMode === 'cloud' && token) {
        try {
          const updated = await deleteCardApi(token, activeBoard.id, cardId)
          replaceBoard(updated)
          pushToast('Card deleted', 'info')
          return true
        } catch (err) {
          pushToast(err.message, 'error')
          return false
        }
      }

      replaceBoard({
        ...activeBoard,
        lists: activeBoard.lists.map((list) => ({
          ...list,
          cards: list.cards
            .filter((c) => c.id !== cardId)
            .map((c) => ({
              ...c,
              blockedByCardIds: (c.blockedByCardIds || []).filter((id) => id !== cardId),
            })),
        })),
      })
      pushToast('Card deleted', 'info')
      return true
    },
    [activeBoard, currentRole, guardRole, pushToast, replaceBoard, syncMode, token],
  )

  const moveCard = useCallback(
    async ({ cardId, targetListId, targetIndex }) => {
      if (!activeBoard || !guardRole(canEditCards(currentRole), 'move cards')) return false

      const previousSnapshot = activeBoard
      const nowIso = new Date().toISOString()

      // Optimistic local move
      let movingCard = null
      let sourceList = null
      const strippedLists = activeBoard.lists.map((list) => {
        const idx = list.cards.findIndex((c) => c.id === cardId)
        if (idx === -1) return list
        sourceList = list
        movingCard = list.cards[idx]
        return { ...list, cards: list.cards.filter((c) => c.id !== cardId) }
      })
      if (!movingCard) return false

      const nextLists = strippedLists.map((list) => {
        if (list.id !== targetListId) return list
        const cards = [...list.cards]
        const bounded = Math.max(0, Math.min(targetIndex ?? cards.length, cards.length))
        const crossedList = sourceList?.id !== list.id
        const updatedCard = {
          ...movingCard,
          updatedAt: nowIso,
          movedToListAt: crossedList ? nowIso : movingCard.movedToListAt,
          completedAt: crossedList
            ? list.stage === 'done'
              ? nowIso
              : sourceList?.stage === 'done'
                ? null
                : movingCard.completedAt
            : movingCard.completedAt,
          status: crossedList && list.stage === 'done' ? 'on_track' : movingCard.status,
        }
        cards.splice(bounded, 0, updatedCard)
        return { ...list, cards }
      })

      replaceBoard({ ...activeBoard, lists: nextLists })

      if (syncMode === 'cloud' && token) {
        try {
          const synced = await reorderCardsApi(token, activeBoard.id, {
            cardId,
            targetListId,
            targetIndex,
          })
          replaceBoard(synced)
          return true
        } catch (err) {
          replaceBoard(previousSnapshot)
          pushToast(err.message || 'Move rejected by server.', 'error')
          return false
        }
      }
      return true
    },
    [activeBoard, currentRole, guardRole, pushToast, replaceBoard, syncMode, token],
  )

  // Team & Access (Owner only)
  const inviteMember = useCallback(
    async ({ name, email, role }) => {
      if (!activeBoard || !guardRole(canManageMembers(currentRole), 'invite team members')) return false
      if (syncMode === 'cloud' && token) {
        try {
          const updated = await inviteMemberApi(token, activeBoard.id, { name, email, role })
          replaceBoard(updated)
          pushToast(`Invited ${email} as ${role}`, 'success')
          return true
        } catch (err) {
          pushToast(err.message, 'error')
          return false
        }
      }

      const cleanEmail = email.trim().toLowerCase()
      if (activeBoard.members.some((m) => m.email.toLowerCase() === cleanEmail)) {
        pushToast(`${cleanEmail} is already on this board.`, 'warning')
        return false
      }
      const resolvedName = name?.trim() || cleanEmail.split('@')[0]
      replaceBoard({
        ...activeBoard,
        members: [
          ...activeBoard.members,
          {
            name: resolvedName,
            email: cleanEmail,
            initials: deriveInitials(resolvedName),
            avatarColor: '#0284C7',
            role,
          },
        ],
      })
      pushToast(`Invited ${resolvedName} as ${role}`, 'success')
      return true
    },
    [activeBoard, currentRole, guardRole, pushToast, replaceBoard, syncMode, token],
  )

  const updateMemberRole = useCallback(
    async (email, role) => {
      if (!activeBoard || !guardRole(canManageMembers(currentRole), 'change member roles')) return false
      if (syncMode === 'cloud' && token) {
        try {
          const updated = await updateMemberRoleApi(token, activeBoard.id, email, role)
          replaceBoard(updated)
          pushToast(`Updated role to ${role}`, 'success')
          return true
        } catch (err) {
          pushToast(err.message, 'error')
          return false
        }
      }

      const owners = activeBoard.members.filter((m) => m.role === 'owner')
      const target = activeBoard.members.find((m) => m.email.toLowerCase() === email.toLowerCase())
      if (target?.role === 'owner' && role !== 'owner' && owners.length <= 1) {
        pushToast('Cannot demote the last remaining Owner.', 'error')
        return false
      }

      replaceBoard({
        ...activeBoard,
        members: activeBoard.members.map((m) =>
          m.email.toLowerCase() === email.toLowerCase() ? { ...m, role } : m,
        ),
      })
      pushToast(`Updated ${target?.name || email} to ${role}`, 'success')
      return true
    },
    [activeBoard, currentRole, guardRole, pushToast, replaceBoard, syncMode, token],
  )

  const removeMember = useCallback(
    async (email) => {
      if (!activeBoard || !guardRole(canManageMembers(currentRole), 'remove members')) return false
      if (syncMode === 'cloud' && token) {
        try {
          const updated = await removeMemberApi(token, activeBoard.id, email)
          replaceBoard(updated)
          pushToast('Member removed', 'info')
          return true
        } catch (err) {
          pushToast(err.message, 'error')
          return false
        }
      }

      const owners = activeBoard.members.filter((m) => m.role === 'owner')
      const target = activeBoard.members.find((m) => m.email.toLowerCase() === email.toLowerCase())
      if (target?.role === 'owner' && owners.length <= 1) {
        pushToast('Cannot remove the last remaining Owner.', 'error')
        return false
      }

      replaceBoard({
        ...activeBoard,
        members: activeBoard.members.filter((m) => m.email.toLowerCase() !== email.toLowerCase()),
      })
      pushToast('Member removed', 'info')
      return true
    },
    [activeBoard, currentRole, guardRole, pushToast, replaceBoard, syncMode, token],
  )

  // AI Board Pulse
  const runBoardPulse = useCallback(async () => {
    if (!activeBoard) return null
    const boardId = activeBoard.id
    setPulseState({ boardId, data: null, loading: true, error: '' })

    if (syncMode === 'cloud' && token) {
      try {
        const result = await generateBoardPulseApi(token, boardId)
        setPulseState({ boardId, data: result, loading: false, error: '' })
        return result
      } catch (err) {
        if (!err.isNetworkError) {
          setPulseState({ boardId, data: null, loading: false, error: err.message })
          pushToast(err.message, 'error')
          return null
        }
      }
    }

    const localResult = buildLocalPulse(activeBoard)
    setPulseState({ boardId, data: localResult, loading: false, error: '' })
    return localResult
  }, [activeBoard, pushToast, syncMode, token])

  return {
    user,
    syncMode,
    aiEngineInfo,
    loading,
    boards,
    activeBoard,
    activeBoardId,
    setActiveBoardId,
    currentRole,
    riskAnalysis,
    pulseState: activePulseState,
    toasts,
    pushToast,
    dismissToast,
    reconnect,
    switchDemoRole,
    signIn,
    register,
    signInWithGoogle,
    signOut,
    createBoard,
    updateBoardSettings,
    deleteBoard,
    addList,
    updateList,
    deleteList,
    createCard,
    updateCard,
    addComment,
    deleteCard,
    moveCard,
    inviteMember,
    updateMemberRole,
    removeMember,
    runBoardPulse,
  }
}
