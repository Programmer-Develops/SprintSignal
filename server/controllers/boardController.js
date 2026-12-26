import crypto from 'crypto'
import Board from '../models/Board.js'
import User, { deriveInitials } from '../models/User.js'
import { getUserBoardRole } from '../middleware/auth.js'
import { analyzeBoardRisks } from '../services/riskEngine.js'
import { generateBoardPulse } from '../services/boardPulseService.js'

const AVATAR_COLORS = ['#2563EB', '#0D9488', '#7C3AED', '#D97706', '#E11D48', '#0284C7']

function makeId(prefix) {
  return `${prefix}-${crypto.randomBytes(4).toString('hex')}`
}

function recordActivity(board, user, role, action, target) {
  board.activity.unshift({
    id: makeId('act'),
    actorName: user.name,
    actorRole: role,
    action,
    target,
    createdAt: new Date(),
  })
  if (board.activity.length > 40) {
    board.activity = board.activity.slice(0, 40)
  }
}

function formatBoardResponse(board, user) {
  const plain = board.toJSON()
  const analysis = analyzeBoardRisks(plain)
  return {
    ...plain,
    currentUserRole: getUserBoardRole(board, user),
    riskSummary: analysis.health,
  }
}

function resolveAssignee(board, assigneeEmail) {
  if (!assigneeEmail) {
    return {
      assigneeEmail: '',
      assigneeName: '',
      assigneeInitials: '',
      assigneeColor: '#475569',
    }
  }
  const clean = assigneeEmail.trim().toLowerCase()
  const member = board.members.find((m) => m.email.toLowerCase() === clean)
  if (!member) {
    return {
      assigneeEmail: clean,
      assigneeName: clean.split('@')[0],
      assigneeInitials: deriveInitials(clean.split('@')[0]),
      assigneeColor: '#475569',
    }
  }
  return {
    assigneeEmail: member.email,
    assigneeName: member.name,
    assigneeInitials: member.initials || deriveInitials(member.name),
    assigneeColor: member.avatarColor || '#2563EB',
  }
}

function findCardLocation(board, cardId) {
  for (const list of board.lists) {
    const idx = list.cards.findIndex((c) => c.id === cardId)
    if (idx !== -1) {
      return { list, card: list.cards[idx], index: idx }
    }
  }
  return null
}

export async function getBoards(req, res) {
  const boards = await Board.find({
    $or: [
      { 'members.userId': req.user._id },
      { 'members.email': req.user.email.toLowerCase() },
    ],
  }).sort({ isDemoBoard: -1, createdAt: 1 })

  const enriched = boards.map((board) => formatBoardResponse(board, req.user))
  res.json(enriched)
}

export async function getBoard(req, res) {
  res.json(formatBoardResponse(req.board, req.user))
}

export async function createBoard(req, res) {
  const title = req.body.title?.trim()
  if (!title) {
    return res.status(400).json({ message: 'Board title is required.' })
  }

  const rawPrefix = (req.body.prefix || title.replace(/[^A-Za-z]/g, '').slice(0, 2) || 'SP')
    .toUpperCase()
    .slice(0, 4)

  const board = await Board.create({
    title,
    description: req.body.description?.trim() || '',
    sprintGoal: req.body.sprintGoal?.trim() || '',
    prefix: rawPrefix,
    nextCardNumber: 101,
    members: [
      {
        userId: req.user._id,
        name: req.user.name,
        email: req.user.email,
        initials: req.user.initials || deriveInitials(req.user.name),
        avatarColor: req.user.avatarColor || '#2563EB',
        role: 'owner',
      },
    ],
    lists: [
      { id: makeId('list'), title: 'Backlog', stage: 'backlog', wipLimit: null, cards: [] },
      { id: makeId('list'), title: 'In Progress', stage: 'active', wipLimit: 3, cards: [] },
      { id: makeId('list'), title: 'In Review', stage: 'review', wipLimit: 2, cards: [] },
      { id: makeId('list'), title: 'Done', stage: 'done', wipLimit: null, cards: [] },
    ],
    activity: [
      {
        id: makeId('act'),
        actorName: req.user.name,
        actorRole: 'owner',
        action: 'created board',
        target: title,
        createdAt: new Date(),
      },
    ],
  })

  res.status(201).json(formatBoardResponse(board, req.user))
}

export async function updateBoardSettings(req, res) {
  const board = req.board
  if (typeof req.body.title === 'string') {
    const cleanTitle = req.body.title.trim()
    if (!cleanTitle) return res.status(400).json({ message: 'Board title cannot be empty.' })
    board.title = cleanTitle
  }
  if (typeof req.body.description === 'string') {
    board.description = req.body.description.trim()
  }
  if (typeof req.body.sprintGoal === 'string') {
    board.sprintGoal = req.body.sprintGoal.trim()
  }

  recordActivity(board, req.user, req.boardRole, 'updated board settings', board.title)
  await board.save()
  res.json(formatBoardResponse(board, req.user))
}

export async function deleteBoard(req, res) {
  await Board.findByIdAndDelete(req.board._id)
  res.status(204).end()
}

export async function createList(req, res) {
  const title = req.body.title?.trim()
  if (!title) {
    return res.status(400).json({ message: 'List title is required.' })
  }

  const stage = ['backlog', 'active', 'review', 'done'].includes(req.body.stage)
    ? req.body.stage
    : 'active'
  const wipLimit =
    req.body.wipLimit === null || req.body.wipLimit === '' || req.body.wipLimit === undefined
      ? null
      : Math.max(1, Number(req.body.wipLimit) || 1)

  const newList = {
    id: req.body.id || makeId('list'),
    title,
    stage,
    wipLimit,
    cards: [],
  }

  req.board.lists.push(newList)
  recordActivity(req.board, req.user, req.boardRole, 'added list', title)
  await req.board.save()
  res.status(201).json(formatBoardResponse(req.board, req.user))
}

export async function updateList(req, res) {
  const list = req.board.lists.find((l) => l.id === req.params.listId)
  if (!list) return res.status(404).json({ message: 'List not found.' })

  if (typeof req.body.title === 'string') {
    const clean = req.body.title.trim()
    if (!clean) return res.status(400).json({ message: 'List title cannot be empty.' })
    list.title = clean
  }
  if (['backlog', 'active', 'review', 'done'].includes(req.body.stage)) {
    list.stage = req.body.stage
  }
  if ('wipLimit' in req.body) {
    list.wipLimit =
      req.body.wipLimit === null || req.body.wipLimit === ''
        ? null
        : Math.max(1, Number(req.body.wipLimit) || 1)
  }

  recordActivity(req.board, req.user, req.boardRole, 'updated list', list.title)
  await req.board.save()
  res.json(formatBoardResponse(req.board, req.user))
}

export async function deleteList(req, res) {
  const index = req.board.lists.findIndex((l) => l.id === req.params.listId)
  if (index === -1) return res.status(404).json({ message: 'List not found.' })

  const [removed] = req.board.lists.splice(index, 1)
  const removedCardIds = new Set(removed.cards.map((c) => c.id))
  for (const list of req.board.lists) {
    for (const card of list.cards) {
      card.blockedByCardIds = card.blockedByCardIds.filter((id) => !removedCardIds.has(id))
    }
  }

  recordActivity(req.board, req.user, req.boardRole, 'deleted list', removed.title)
  await req.board.save()
  res.json(formatBoardResponse(req.board, req.user))
}

export async function createCard(req, res) {
  const list = req.board.lists.find((l) => l.id === req.params.listId)
  if (!list) return res.status(404).json({ message: 'Target list not found.' })

  const title = req.body.title?.trim()
  if (!title) return res.status(400).json({ message: 'Card title is required.' })

  const cardNumber = req.board.nextCardNumber || 101
  req.board.nextCardNumber = cardNumber + 1
  const key = `${req.board.prefix || 'SS'}-${cardNumber}`
  const assignee = resolveAssignee(req.board, req.body.assigneeEmail)
  const now = new Date()

  const newCard = {
    id: req.body.id || makeId('card'),
    key,
    title,
    description: req.body.description?.trim() || '',
    priority: ['urgent', 'high', 'medium', 'low'].includes(req.body.priority)
      ? req.body.priority
      : 'medium',
    labels: Array.isArray(req.body.labels) ? req.body.labels.filter(Boolean).slice(0, 5) : [],
    dueDate: typeof req.body.dueDate === 'string' ? req.body.dueDate.trim() : '',
    ...assignee,
    status: ['on_track', 'at_risk', 'blocked'].includes(req.body.status)
      ? req.body.status
      : 'on_track',
    blockerReason: typeof req.body.blockerReason === 'string' ? req.body.blockerReason.trim() : '',
    blockedByCardIds: Array.isArray(req.body.blockedByCardIds) ? req.body.blockedByCardIds : [],
    checklist: Array.isArray(req.body.checklist) ? req.body.checklist : [],
    comments: [],
    createdBy: req.user.name,
    createdAt: now,
    updatedAt: now,
    movedToListAt: now,
    completedAt: list.stage === 'done' ? now : null,
  }

  list.cards.push(newCard)
  recordActivity(req.board, req.user, req.boardRole, 'created card', `${key} ${title}`)
  await req.board.save()
  res.status(201).json(formatBoardResponse(req.board, req.user))
}

export async function updateCard(req, res) {
  const loc = findCardLocation(req.board, req.params.cardId)
  if (!loc) return res.status(404).json({ message: 'Card not found.' })

  const { list: currentList, card } = loc
  const previousStatus = card.status
  const now = new Date()

  if (typeof req.body.title === 'string') {
    const clean = req.body.title.trim()
    if (!clean) return res.status(400).json({ message: 'Card title cannot be empty.' })
    card.title = clean
  }
  if (typeof req.body.description === 'string') card.description = req.body.description.trim()
  if (['urgent', 'high', 'medium', 'low'].includes(req.body.priority)) card.priority = req.body.priority
  if (Array.isArray(req.body.labels)) card.labels = req.body.labels.filter(Boolean).slice(0, 5)
  if (typeof req.body.dueDate === 'string') card.dueDate = req.body.dueDate.trim()
  if ('assigneeEmail' in req.body) {
    Object.assign(card, resolveAssignee(req.board, req.body.assigneeEmail))
  }
  if (['on_track', 'at_risk', 'blocked'].includes(req.body.status)) {
    card.status = req.body.status
  }
  if (typeof req.body.blockerReason === 'string') {
    card.blockerReason = req.body.blockerReason.trim()
  }
  if (Array.isArray(req.body.blockedByCardIds)) {
    card.blockedByCardIds = req.body.blockedByCardIds.filter((id) => id !== card.id)
  }
  if (Array.isArray(req.body.checklist)) {
    card.checklist = req.body.checklist
  }

  card.updatedAt = now

  // Optional list move via card edit modal
  if (req.body.targetListId && req.body.targetListId !== currentList.id) {
    const destList = req.board.lists.find((l) => l.id === req.body.targetListId)
    if (destList) {
      const [moved] = currentList.cards.splice(loc.index, 1)
      moved.movedToListAt = now
      moved.completedAt = destList.stage === 'done' ? now : null
      if (destList.stage === 'done') {
        moved.status = 'on_track'
      }
      destList.cards.push(moved)
    }
  }

  const actionLabel =
    previousStatus !== card.status && card.status === 'blocked'
      ? 'flagged blocked'
      : 'updated card'
  recordActivity(req.board, req.user, req.boardRole, actionLabel, `${card.key} ${card.title}`)
  await req.board.save()
  res.json(formatBoardResponse(req.board, req.user))
}

export async function addCardComment(req, res) {
  const loc = findCardLocation(req.board, req.params.cardId)
  if (!loc) return res.status(404).json({ message: 'Card not found.' })

  const text = req.body.text?.trim()
  if (!text) return res.status(400).json({ message: 'Comment text is required.' })

  const now = new Date()
  loc.card.comments.push({
    id: makeId('cmt'),
    authorName: req.user.name,
    authorInitials: req.user.initials || deriveInitials(req.user.name),
    authorRole: req.boardRole,
    text,
    createdAt: now,
  })
  loc.card.updatedAt = now

  recordActivity(req.board, req.user, req.boardRole, 'commented on', `${loc.card.key} ${loc.card.title}`)
  await req.board.save()
  res.status(201).json(formatBoardResponse(req.board, req.user))
}

export async function deleteCard(req, res) {
  const loc = findCardLocation(req.board, req.params.cardId)
  if (!loc) return res.status(404).json({ message: 'Card not found.' })

  const [removed] = loc.list.cards.splice(loc.index, 1)
  for (const list of req.board.lists) {
    for (const card of list.cards) {
      card.blockedByCardIds = card.blockedByCardIds.filter((id) => id !== removed.id)
    }
  }

  recordActivity(req.board, req.user, req.boardRole, 'deleted card', `${removed.key} ${removed.title}`)
  await req.board.save()
  res.json(formatBoardResponse(req.board, req.user))
}

export async function reorderCards(req, res) {
  const { cardId, targetListId, targetIndex } = req.body
  if (!cardId || !targetListId) {
    return res.status(400).json({ message: 'cardId and targetListId are required.' })
  }

  const loc = findCardLocation(req.board, cardId)
  if (!loc) return res.status(404).json({ message: 'Card not found.' })

  const destList = req.board.lists.find((l) => l.id === targetListId)
  if (!destList) return res.status(404).json({ message: 'Target list not found.' })

  const [card] = loc.list.cards.splice(loc.index, 1)
  const boundedIndex = Math.max(
    0,
    Math.min(typeof targetIndex === 'number' ? targetIndex : destList.cards.length, destList.cards.length),
  )

  const now = new Date()
  card.updatedAt = now
  if (loc.list.id !== destList.id) {
    card.movedToListAt = now
    if (destList.stage === 'done') {
      card.completedAt = now
      card.status = 'on_track'
    } else if (loc.list.stage === 'done') {
      card.completedAt = null
    }
    recordActivity(
      req.board,
      req.user,
      req.boardRole,
      `moved to ${destList.title}`,
      `${card.key} ${card.title}`,
    )
  }

  destList.cards.splice(boundedIndex, 0, card)
  await req.board.save()
  res.json(formatBoardResponse(req.board, req.user))
}

export async function inviteMember(req, res) {
  const email = req.body.email?.trim().toLowerCase()
  const name = req.body.name?.trim()
  const role = ['owner', 'member', 'viewer'].includes(req.body.role) ? req.body.role : 'member'

  if (!email || !email.includes('@')) {
    return res.status(400).json({ message: 'Valid email is required.' })
  }

  const existing = req.board.members.find((m) => m.email.toLowerCase() === email)
  if (existing) {
    return res.status(409).json({ message: `${email} is already a member of this board.` })
  }

  const registeredUser = await User.findOne({ email })
  const resolvedName = registeredUser?.name || name || email.split('@')[0]
  const color = registeredUser?.avatarColor || AVATAR_COLORS[req.board.members.length % AVATAR_COLORS.length]

  req.board.members.push({
    userId: registeredUser?._id || null,
    name: resolvedName,
    email,
    initials: registeredUser?.initials || deriveInitials(resolvedName),
    avatarColor: color,
    role,
    joinedAt: new Date(),
  })

  recordActivity(req.board, req.user, req.boardRole, `invited ${role}`, resolvedName)
  await req.board.save()
  res.status(201).json(formatBoardResponse(req.board, req.user))
}

export async function updateMemberRole(req, res) {
  const targetEmail = decodeURIComponent(req.params.email || '').toLowerCase()
  const nextRole = req.body.role

  if (!['owner', 'member', 'viewer'].includes(nextRole)) {
    return res.status(400).json({ message: 'Role must be owner, member, or viewer.' })
  }

  const member = req.board.members.find((m) => m.email.toLowerCase() === targetEmail)
  if (!member) {
    return res.status(404).json({ message: 'Member not found on this board.' })
  }

  const owners = req.board.members.filter((m) => m.role === 'owner')
  if (member.role === 'owner' && nextRole !== 'owner' && owners.length <= 1) {
    return res.status(400).json({
      message: 'Cannot demote the last remaining Owner. Assign another Owner first.',
    })
  }

  member.role = nextRole
  recordActivity(req.board, req.user, req.boardRole, `set role to ${nextRole}`, member.name)
  await req.board.save()
  res.json(formatBoardResponse(req.board, req.user))
}

export async function removeMember(req, res) {
  const targetEmail = decodeURIComponent(req.params.email || '').toLowerCase()
  const index = req.board.members.findIndex((m) => m.email.toLowerCase() === targetEmail)
  if (index === -1) {
    return res.status(404).json({ message: 'Member not found on this board.' })
  }

  const member = req.board.members[index]
  const owners = req.board.members.filter((m) => m.role === 'owner')
  if (member.role === 'owner' && owners.length <= 1) {
    return res.status(400).json({ message: 'Cannot remove the last remaining Owner.' })
  }

  req.board.members.splice(index, 1)
  recordActivity(req.board, req.user, req.boardRole, 'removed member', member.name)
  await req.board.save()
  res.json(formatBoardResponse(req.board, req.user))
}

export async function runBoardPulse(req, res) {
  const pulse = await generateBoardPulse(req.board.toJSON())
  res.json(pulse)
}
