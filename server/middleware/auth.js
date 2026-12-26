import jwt from 'jsonwebtoken'
import Board from '../models/Board.js'
import User from '../models/User.js'

const JWT_SECRET = process.env.JWT_SECRET || 'sprintsignal-dev-secret-change-in-prod'
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '7d'

export const ROLE_MATRIX = {
  owner: {
    label: 'Owner',
    summary: 'Full workspace control including lists, WIP limits, board settings, and member roles.',
    permissions: [
      'board:read',
      'board:update',
      'board:delete',
      'list:manage',
      'card:write',
      'card:move',
      'card:delete',
      'member:manage',
      'pulse:run',
    ],
  },
  member: {
    label: 'Member',
    summary: 'Create, edit, move, and comment on cards, and run Board Pulse stand-up briefs.',
    permissions: [
      'board:read',
      'card:write',
      'card:move',
      'card:delete',
      'pulse:run',
    ],
  },
  viewer: {
    label: 'Viewer',
    summary: 'Read-only access to boards, risk signals, and AI Board Pulse stand-up reports.',
    permissions: ['board:read', 'pulse:run'],
  },
}

export function signToken(user) {
  return jwt.sign(
    {
      sub: user.id || user._id.toString(),
      email: user.email,
      name: user.name,
    },
    JWT_SECRET,
    { expiresIn: JWT_EXPIRES_IN },
  )
}

export async function requireAuth(req, res, next) {
  try {
    const authHeader = req.headers.authorization || ''
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : null

    if (!token) {
      return res.status(401).json({
        code: 'AUTH_REQUIRED',
        message: 'Authentication required. Please sign in or choose a demo role.',
      })
    }

    const payload = jwt.verify(token, JWT_SECRET)
    const user = await User.findById(payload.sub)
    if (!user) {
      return res.status(401).json({
        code: 'INVALID_SESSION',
        message: 'Session expired or user no longer exists.',
      })
    }

    req.user = user
    next()
  } catch (err) {
    return res.status(401).json({
      code: 'INVALID_TOKEN',
      message: 'Invalid or expired access token.',
    })
  }
}

export function getUserBoardRole(board, user) {
  if (!board || !user) return null
  const userIdStr = user._id ? user._id.toString() : String(user.id || '')
  const userEmail = (user.email || '').toLowerCase()

  const membership = board.members.find(
    (member) =>
      (member.userId && member.userId.toString() === userIdStr) ||
      (member.email && member.email.toLowerCase() === userEmail),
  )

  return membership ? membership.role : null
}

export function requireBoardRole(allowedRoles) {
  return async function checkBoardRole(req, res, next) {
    try {
      const board = await Board.findById(req.params.id)
      if (!board) {
        return res.status(404).json({ code: 'BOARD_NOT_FOUND', message: 'Board not found.' })
      }

      const currentRole = getUserBoardRole(board, req.user)
      if (!currentRole || !allowedRoles.includes(currentRole)) {
        return res.status(403).json({
          code: 'FORBIDDEN_ROLE',
          message: currentRole
            ? `Your role (${currentRole}) cannot perform this action. Required: ${allowedRoles.join(' or ')}.`
            : 'You do not have access to this board.',
          currentRole: currentRole || 'none',
          requiredRoles: allowedRoles,
        })
      }

      req.board = board
      req.boardRole = currentRole
      next()
    } catch (err) {
      next(err)
    }
  }
}
