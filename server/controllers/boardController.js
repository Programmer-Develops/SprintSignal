import Board from '../models/Board.js'

export async function getBoards(req, res) {
  const boards = await Board.find().sort({ updatedAt: -1 })
  res.json(boards)
}

export async function getBoard(req, res) {
  const board = await Board.findById(req.params.id)
  if (!board) return res.status(404).json({ message: 'Board not found' })
  res.json(board)
}

export async function createBoard(req, res) {
  const title = req.body.title?.trim()
  if (!title) return res.status(400).json({ message: 'Board title is required' })
  const board = await Board.create({
    title,
    lists: req.body.lists || [
      { title: 'Backlog', cards: [] },
      { title: 'In Progress', cards: [] },
      { title: 'Done', cards: [] },
    ],
  })
  res.status(201).json(board)
}

export async function updateBoard(req, res) {
  const board = await Board.findByIdAndUpdate(
    req.params.id,
    { title: req.body.title, lists: req.body.lists },
    { new: true, runValidators: true },
  )
  if (!board) return res.status(404).json({ message: 'Board not found' })
  res.json(board)
}

export async function deleteBoard(req, res) {
  const board = await Board.findByIdAndDelete(req.params.id)
  if (!board) return res.status(404).json({ message: 'Board not found' })
  res.status(204).end()
}