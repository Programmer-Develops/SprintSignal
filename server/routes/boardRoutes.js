import { Router } from 'express'
import {
  createBoard,
  deleteBoard,
  getBoard,
  getBoards,
  updateBoard,
} from '../controllers/boardController.js'

const router = Router()

router.get('/', getBoards)
router.post('/', createBoard)
router.get('/:id', getBoard)
router.put('/:id', updateBoard)
router.delete('/:id', deleteBoard)

export default router