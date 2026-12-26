import { Router } from 'express'
import {
  addCardComment,
  createBoard,
  createCard,
  createList,
  deleteBoard,
  deleteCard,
  deleteList,
  getBoard,
  getBoards,
  inviteMember,
  removeMember,
  reorderCards,
  runBoardPulse,
  updateBoardSettings,
  updateCard,
  updateList,
  updateMemberRole,
} from '../controllers/boardController.js'
import { requireAuth, requireBoardRole } from '../middleware/auth.js'

const router = Router()

// Every board route requires a verified JWT session
router.use(requireAuth)

// Board discovery & creation
router.get('/', getBoards)
router.post('/', createBoard)

// Single-board read + AI Board Pulse (accessible to Owner, Member, and Viewer)
router.get('/:id', requireBoardRole(['owner', 'member', 'viewer']), getBoard)
router.post('/:id/pulse', requireBoardRole(['owner', 'member', 'viewer']), runBoardPulse)

// Board settings & deletion (Owner only)
router.patch('/:id', requireBoardRole(['owner']), updateBoardSettings)
router.delete('/:id', requireBoardRole(['owner']), deleteBoard)

// List / column structure & WIP limits (Owner only)
router.post('/:id/lists', requireBoardRole(['owner']), createList)
router.patch('/:id/lists/:listId', requireBoardRole(['owner']), updateList)
router.delete('/:id/lists/:listId', requireBoardRole(['owner']), deleteList)

// Card operations & drag-and-drop (Owner & Member; strictly forbidden for Viewer)
router.post('/:id/lists/:listId/cards', requireBoardRole(['owner', 'member']), createCard)
router.patch('/:id/cards/:cardId', requireBoardRole(['owner', 'member']), updateCard)
router.post('/:id/cards/:cardId/comments', requireBoardRole(['owner', 'member']), addCardComment)
router.delete('/:id/cards/:cardId', requireBoardRole(['owner', 'member']), deleteCard)
router.post('/:id/reorder', requireBoardRole(['owner', 'member']), reorderCards)

// Team & Role-Based Access management (Owner only)
router.post('/:id/members', requireBoardRole(['owner']), inviteMember)
router.patch('/:id/members/:email', requireBoardRole(['owner']), updateMemberRole)
router.delete('/:id/members/:email', requireBoardRole(['owner']), removeMember)

export default router
